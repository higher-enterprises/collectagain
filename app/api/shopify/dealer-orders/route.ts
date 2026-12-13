import {createHmac,timingSafeEqual} from 'node:crypto';
import {NextResponse} from 'next/server';
import {dealerConnectionsForDomain} from '@/lib/shopify/dealers';
import {dealerBagDb,dealerReferenceAttribute,uuidPattern} from '@/lib/shopify/dealer-bag';

export async function POST(request:Request){
 try{
   const shop=request.headers.get('x-shopify-shop-domain')?.toLowerCase()??'';
   const topic=request.headers.get('x-shopify-topic');
   if(!/^[a-z0-9][a-z0-9-]{0,62}[.]myshopify[.]com$/.test(shop)||(topic!=='orders/create'&&topic!=='orders/paid'))
     return new NextResponse(null,{status:401});
   const configs=await dealerConnectionsForDomain(shop);
   if(!configs.length)return new NextResponse(null,{status:401});
   const signature=Buffer.from(request.headers.get('x-shopify-hmac-sha256')??'','base64');
   const raw=Buffer.from(await request.arrayBuffer());
   const authenticated=configs.filter(c=>{
     if(!c.webhookSecret)return false;
     const expected=createHmac('sha256',c.webhookSecret).update(raw).digest();
     return expected.length===signature.length&&timingSafeEqual(expected,signature);
   });
   if(!authenticated.length)return new NextResponse(null,{status:401});
   const order=JSON.parse(raw.toString('utf8'));
   const attribute=Array.isArray(order.note_attributes)
     ?order.note_attributes.find((a:{name?:string;value?:unknown})=>a?.name===dealerReferenceAttribute):null;
   if(!attribute||typeof attribute.value!=='string'||!uuidPattern.test(attribute.value))
     return new NextResponse(null,{status:204});
   const orderId=String(order.admin_graphql_api_id??order.id??'');
   if(!/^(gid:\/\/shopify\/Order\/)?\d+$/.test(orderId))return new NextResponse(null,{status:400});
   const db=dealerBagDb();
   const {data:cart,error}=await db.from('dealer_bag_carts').select('listing_id').eq('id',attribute.value).eq('shop_domain',shop).maybeSingle();
   if(error)return new NextResponse(null,{status:503});
   if(!cart)return new NextResponse(null,{status:204});
   if(!authenticated.some(c=>c.listingId===cart.listing_id))return new NextResponse(null,{status:401});
   const r=await db.rpc('ca_dealer_bag_order',{
     cart_reference:attribute.value,shop,shop_order:orderId,payment_status:topic==='orders/paid'?'paid':String(order.financial_status??'').slice(0,50),
   });
   if(r.error)return new NextResponse(null,{status:503});
   return new NextResponse(null,{status:204});
 }catch{return new NextResponse(null,{status:503});}
}
