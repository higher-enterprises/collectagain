import {randomUUID} from 'node:crypto';
import {isIP} from 'node:net';
import {cookies} from 'next/headers';
import {NextResponse} from 'next/server';
import {getDealer,dealerConnection,dealerCheckoutUrl} from '@/lib/shopify/dealers';
import {getDetail} from '@/lib/shopify/detail';
import {
 changeDealerCart,dealerBagCookie,dealerBagDb,dealerReferenceAttribute,readDealerCart,uuidPattern,type DealerCartRow,
} from '@/lib/shopify/dealer-bag';

export const dynamic='force-dynamic';
const json=(d:unknown,status=200)=>NextResponse.json(d,{status,headers:{'Cache-Control':'no-store'}});
function buyerIp(request:Request){
 const value=request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
 return value&&isIP(value)?value:undefined;
}
const publicCart=(cart:NonNullable<Awaited<ReturnType<typeof readDealerCart>>>)=>({
 totalQuantity:cart.totalQuantity,lines:cart.lines,cost:cart.cost,
});
async function reserve(row:DealerCartRow,key:string){
 const now=new Date();
 const response=await dealerBagDb().from('dealer_bag_carts')
   .update({mutation_key:key,mutation_until:new Date(now.getTime()+90_000).toISOString()})
   .eq('id',row.id).eq('bag_id',row.bag_id).eq('status',row.status)
   .or(`mutation_key.is.null,mutation_until.lt.${now.toISOString()}`).select('*').maybeSingle();
 if(response.error)throw response.error;
 return response.data as DealerCartRow|null;
}

export async function GET(request:Request){
 const bag=(await cookies()).get(dealerBagCookie)?.value;
 if(!bag||!uuidPattern.test(bag))return json({sections:[],recentOrders:[]});
 try{
   const db=dealerBagDb();
   const fields='*,directory_listings(name,slug)';
   const [open,orders]=await Promise.all([
     db.from('dealer_bag_carts').select(fields).eq('bag_id',bag).in('status',['active','checkout']).order('created_at'),
     db.from('dealer_bag_carts').select(fields).eq('bag_id',bag).eq('status','ordered')
       .gte('ordered_at',new Date(Date.now()-86_400_000).toISOString()).order('ordered_at',{ascending:false}).limit(12),
   ]);
   if(open.error||orders.error)throw open.error??orders.error;
   const sections=await Promise.all((open.data as DealerCartRow[]).map(async row=>{
     const seller=row.directory_listings;
     const shop=await dealerConnection(row.listing_id).catch(()=>null);
     const section={id:row.id,seller:seller?.name??'Dealer',status:row.status};
     if(!shop||shop.domain!==row.shop_domain)return {...section,cart:null,unavailable:true};
     if(!row.shopify_cart_id)return {...section,cart:null,unavailable:false};
     try{
       const cart=await readDealerCart(shop,row.shopify_cart_id,buyerIp(request));
       return {...section,cart:cart?.totalQuantity?publicCart(cart):null,unavailable:!cart};
     }catch{return {...section,cart:null,unavailable:true};}
   }));
   return json({sections:sections.filter(section=>section.cart||section.unavailable),recentOrders:(orders.data as DealerCartRow[]).map(row=>({
     id:row.id,seller:row.directory_listings?.name??'Dealer',paymentStatus:row.order_payment_status,
   }))});
 }catch{return json({error:'Unable to load dealer bags.'},502);}
}

export async function POST(request:Request){
 if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'JSON required.'},415);
 const jar=await cookies();
 const prior=jar.get(dealerBagCookie)?.value;
 const bag=prior&&uuidPattern.test(prior)?prior:randomUUID();
 let locked:DealerCartRow|null=null;
 const key=randomUUID();
 try{
   const input=await request.json();
   const action=input.action;
   if(!['add','update','checkout'].includes(action))return json({error:'Invalid shopping bag action.'},400);
   const db=dealerBagDb();
   let row:DealerCartRow|null=null;
   let slug:string;
   if(action==='add'){
     if(typeof input.seller!=='string'||!(/^[a-z0-9-]{1,255}$/).test(input.seller)
       ||typeof input.handle!=='string'||!(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,254}$/).test(input.handle)
       ||typeof input.variantId!=='string'||!(/^gid:\/\/shopify\/ProductVariant\/\d+$/).test(input.variantId)
       ||!Number.isInteger(input.quantity)||input.quantity<1||input.quantity>99)
       return json({error:'Invalid dealer item or quantity.'},400);
     slug=input.seller;
   }else{
     if(typeof input.section!=='string'||!uuidPattern.test(input.section))return json({error:'Invalid dealer bag.'},400);
     const result=await db.from('dealer_bag_carts').select('*,directory_listings(name,slug)')
       .eq('bag_id',bag).eq('id',input.section).in('status',['active','checkout']).maybeSingle();
     if(result.error)throw result.error;
     row=result.data as DealerCartRow|null;
     if(!row?.directory_listings)return json({error:'Dealer bag unavailable.'},404);
     slug=row.directory_listings.slug;
   }
   const dealer=await getDealer(slug);
   if(!dealer)return json({error:'Dealer is unavailable.'},404);
   const {listing,shop}=dealer;
   const ip=buyerIp(request);
   if(row&&row.shop_domain!==shop.domain)return json({error:'Dealer bag belongs to a previous store connection.'},409);

   if(action==='add'){
     const product=await getDetail(input.handle,shop);
     if(!product)return json({error:'Dealer item is not listed.'},404);
     if(!product?.variants.nodes.some(v=>v.id===input.variantId&&v.availableForSale))
       return json({error:'This option is unavailable from the dealer.'},409);
     for(let attempt=0;attempt<2;attempt++){
       const open=await db.from('dealer_bag_carts').select('*').eq('bag_id',bag).eq('listing_id',listing.id)
         .eq('status','active').maybeSingle();
       if(open.error)throw open.error;
       if(open.data){
         const current=open.data as DealerCartRow;
         if(current.shop_domain!==shop.domain)return json({error:'Dealer store connection changed.'},409);
         locked=await reserve(current,key);
         if(!locked)return json({error:'Dealer bag is updating. Try again.'},409);
         if(locked.shopify_cart_id&&!await readDealerCart(shop,locked.shopify_cart_id,ip)){
           const retired=await db.from('dealer_bag_carts').update({status:'unavailable',mutation_key:null,mutation_until:null})
             .eq('id',locked.id).eq('mutation_key',key);
           if(retired.error)throw retired.error;
           locked=null;
           continue;
         }
       }else{
         const created=await db.from('dealer_bag_carts').insert({
           bag_id:bag,listing_id:listing.id,shop_domain:shop.domain,mutation_key:key,
           mutation_until:new Date(Date.now()+90_000).toISOString(),
         }).select().single();
         if(created.error?.code==='23505')return json({error:'Dealer bag is updating. Try again.'},409);
         if(created.error)throw created.error;
         locked=created.data as DealerCartRow;
       }
       break;
     }
     if(!locked)return json({error:'Dealer bag is updating. Try again.'},409);
     const lines=[{merchandiseId:input.variantId,quantity:input.quantity}];
     const cartId=locked.shopify_cart_id;
     const result=cartId
       ?await changeDealerCart(shop,'add',{id:cartId,lines},ip)
       :await changeDealerCart(shop,'create',{input:{lines,attributes:[{key:dealerReferenceAttribute,value:locked.id}]}},ip);
     if(!result.cart||result.userErrors.length)return json({error:result.userErrors[0]?.message??'Item could not be added.'},409);
     const saved=await db.from('dealer_bag_carts').update({shopify_cart_id:result.cart.id}).eq('id',locked.id).eq('mutation_key',key).select('id').maybeSingle();
     if(saved.error)throw saved.error;
     if(!saved.data)return json({error:'Dealer bag changed. Refresh before retrying.'},409);
     if(bag!==prior)jar.set(dealerBagCookie,bag,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:60*60*24*30});
     return json(publicCart(result.cart));
   }

   if(!row?.shopify_cart_id)return json({error:'Dealer bag is empty.'},409);
   if(action==='update'&&row.status!=='active')return json({error:'This bag is already in checkout.'},409);
   locked=await reserve(row,key);
   if(!locked)return json({error:'Dealer bag is updating. Try again.'},409);
   if(action==='checkout'){
     const checkoutUrl=await dealerCheckoutUrl(shop,row.shopify_cart_id,ip);
     if(!checkoutUrl)return json({error:'This dealer checkout has expired or is empty.'},409);
     const result=await db.from('dealer_bag_carts').update({status:'checkout'}).eq('id',row.id).eq('mutation_key',key)
       .select('id').maybeSingle();
     if(result.error)throw result.error;
     if(!result.data)return json({error:'Dealer bag already closed.'},409);
     return json({checkoutUrl});
   }
   if(typeof input.lineId!=='string'||input.lineId.length>300||!Number.isInteger(input.quantity)||input.quantity<0||input.quantity>99)
     return json({error:'Invalid item or quantity.'},400);
   const result=input.quantity===0
     ?await changeDealerCart(shop,'remove',{id:row.shopify_cart_id,lineIds:[input.lineId]},ip)
     :await changeDealerCart(shop,'update',{id:row.shopify_cart_id,lines:[{id:input.lineId,quantity:input.quantity}]},ip);
   if(!result.cart||result.userErrors.length)return json({error:result.userErrors[0]?.message??'Dealer bag could not be updated.'},409);
   return json(publicCart(result.cart));
 }catch{return json({error:'Unable to update the dealer bag. Try again.'},502);}
 finally{
   if(locked){
     await dealerBagDb().from('dealer_bag_carts').update({mutation_key:null,mutation_until:null})
       .eq('id',locked.id).eq('mutation_key',key);
   }
 }
}
