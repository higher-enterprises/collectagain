import {createClient} from '@supabase/supabase-js';
import {NextRequest,NextResponse} from 'next/server';
import {mercurFetch} from '@/lib/mercur/client';
import {getSeller} from '@/lib/mercur/sellers';
import {dealerConnection} from '@/lib/shopify/dealers';
import {shopifyFetch} from '@/lib/shopify';
import {createHash} from 'node:crypto';
export const runtime='nodejs';
export const maxDuration=60;
type Variant={id:string;title:string;sku:string|null;price:{amount:string;currencyCode:string};quantityAvailable:number|null;selectedOptions:{name:string;value:string}[]};
type Product={id:string;title:string;description:string;images:{nodes:{url:string}[]};variants:{nodes:Variant[];pageInfo:{hasNextPage:boolean}}};
const fields=`id title description images(first:50){nodes{url}} variants(first:100){nodes{id title sku price{amount currencyCode} quantityAvailable selectedOptions{name value}} pageInfo{hasNextPage}}`;
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status});
class ProductWriteError extends Error {constructor(public status:number,message:string){super(message);}}
async function post(path:string,body:unknown){
 const base=process.env.MERCUR_BACKEND_URL,key=process.env.MERCUR_SECRET_API_KEY;
 if(!base||!key)throw new Error('Mercur configuration missing');
 const r=await fetch(base.replace(/\/$/,'')+path,{method:'POST',headers:{Authorization:`Basic ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok){const detail=await r.json().catch(()=>({}));const msg=typeof detail.message==='string'?detail.message.slice(0,350):'Request rejected';console.error('Mercur product write',r.status,msg);throw new ProductWriteError(r.status,r.status===400||r.status===422?`Mercur validation (${r.status}): ${msg}`:`Mercur product write failed (${r.status})`);}
 return await r.json() as {product:{id:string;handle:string;metadata?:Record<string,unknown>}};
}
async function run(req:NextRequest){
 try{
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:'Sign in required'},401);
 const id=req.nextUrl.searchParams.get('listingId')??'';
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return reply({error:'Invalid business'},400);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,key=process.env.SUPABASE_SERVICE_ROLE_KEY!;
 const auth=createClient(url,anon,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:{user},error}=await auth.auth.getUser(token);
 if(error||!user?.email_confirmed_at)return reply({error:'Verified sign in required'},401);
 const manager=await auth.rpc('ca_business_manager',{l:id});
 if(manager.error||manager.data!==true)return reply({error:'Manager access required'},403);
 const db=createClient(url,key,{auth:{persistSession:false}});
 const claim=await db.from('business_claims').select('id').eq('listing_id',id).eq('status','approved').not('reviewed_at','is',null).not('reviewed_by','is',null).or('proof_path.not.is.null,review_note.like.Administrator attested evidence review: *').limit(1);
 if(claim.error||!claim.data?.length)return reply({error:'Approved business required'},403);
 const listing=await db.from('directory_listings').select('id').eq('id',id).eq('published',true).eq('is_demo',false).single();
 if(listing.error)return reply({error:'Business unavailable'},403);
 const connection=await db.from('mercur_business_connections').select('seller_id,state').eq('listing_id',id).single();
 if(connection.error||connection.data.state!=='connected')return reply({error:'Activate marketplace first'},409);
 const seller=await getSeller(connection.data.seller_id);
 if(seller.external_id!==id||seller.status!=='open')return reply({error:'Seller unavailable'},403);
 const shop=await dealerConnection(id);
 if(req.method==='GET'){
 const rows=await db.from('ca_commerce_products').select('*').eq('listing_id',id).order('updated_at',{ascending:false});if(rows.error)throw rows.error;
 if(req.nextUrl.searchParams.get('source')==='shopify'){
 if(!shop)return reply({error:'Connect Shopify first'},409);
 const cursor=req.nextUrl.searchParams.get('cursor');
 const result=await shopifyFetch<{products:{nodes:Product[];pageInfo:{hasNextPage:boolean;endCursor:string|null}}}>(`query($cursor:String){products(first:10,after:$cursor){nodes{${fields}} pageInfo{hasNextPage endCursor}}}`,{cursor},shop);
 return reply(result.products);
 }
 return reply({products:rows.data,shopify:!!shop});
 }
 const body=await req.json();
 if(!['create','import','sync'].includes(body.action))return reply({error:'Invalid action'},400);
 let sourceKey:string;let snapshot:Product;let domain:string|null=null;
 if(body.action==='create'){
 if(typeof body.title!=='string'||!body.title.trim()||body.title.length>250||typeof body.requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(body.requestId))return reply({error:'Invalid title or request ID'},400);
 const price=Number(body.price);if(!Number.isFinite(price)||price<0||!Number.isSafeInteger(Number(body.quantity))||Number(body.quantity)<0)return reply({error:'Invalid price or quantity'},400);
 sourceKey='native:'+body.requestId;
 snapshot={id:sourceKey,title:body.title.trim(),description:String(body.description??'').slice(0,20000),images:{nodes:[]},variants:{nodes:[{id:sourceKey,title:'Default',sku:String(body.sku??'').slice(0,200),price:{amount:price.toFixed(2),currencyCode:'USD'},quantityAvailable:Number(body.quantity),selectedOptions:[{name:'Title',value:'Default'}]}],pageInfo:{hasNextPage:false}}};
 }else{
 if(!shop||typeof body.shopifyId!=='string'||!/^gid:\/\/shopify\/Product\/\d+$/.test(body.shopifyId))return reply({error:'Invalid Shopify product'},400);
 domain=shop.domain;sourceKey=`shopify:${domain}:${body.shopifyId}`;
 const result=await shopifyFetch<{product:Product|null}>(`query($id:ID!){product(id:$id){${fields}}}`,{id:body.shopifyId},shop);
 if(!result.product)return reply({error:'Product unavailable through Shopify Storefront API'},404);
 snapshot=result.product;
 if(snapshot.variants.pageInfo.hasNextPage)return reply({error:'More than 100 variants: import not supported in this test'},422);
 }
 const handle='ca-'+createHash('sha256').update(id+':'+sourceKey).digest('hex').slice(0,40);
 const old=await db.from('ca_commerce_products').select('*').eq('listing_id',id).eq('source_key',sourceKey).maybeSingle();if(old.error)throw old.error;
 if(old.data?.product_id&&body.action!=='sync')return reply({productId:old.data.product_id,existing:true});
 if(body.action==='sync'&&!old.data?.product_id)return reply({error:'Import first'},409);
 const metadata={ca_listing_id:id,ca_source_key:sourceKey,ca_shopify_domain:domain,ca_source_variants:snapshot.variants.nodes};
 const productFields={title:snapshot.title,description:snapshot.description,images:snapshot.images.nodes.map(x=>({url:x.url})),thumbnail:snapshot.images.nodes[0]?.url??null,metadata};
 if(old.data?.product_id){
 const productId=old.data.product_id;
 const owned=await mercurFetch<{products:{id:string}[]}>(`/admin/products?id=${encodeURIComponent(productId)}&seller_id=${encodeURIComponent(seller.id)}`);
 const current=await mercurFetch<{product:{status:string;metadata?:Record<string,unknown>}}>(`/admin/products/${encodeURIComponent(productId)}?fields=id,status,metadata`);
 if(!owned.products.some(p=>p.id===productId)||current.product.metadata?.ca_listing_id!==id||current.product.metadata?.ca_source_key!==sourceKey||current.product.status!=='draft')return reply({error:'Draft ownership check failed'},409);
 const before=old.data.snapshot as Product;
 if(JSON.stringify(before.variants.nodes.map(v=>[v.id,v.title,v.sku,v.selectedOptions]))!==JSON.stringify(snapshot.variants.nodes.map(v=>[v.id,v.title,v.sku,v.selectedOptions])))return reply({error:'Variant structure changed; manual reconciliation required'},409);
 await post(`/admin/products/${encodeURIComponent(productId)}`,productFields);
 const saved=await db.from('ca_commerce_products').update({snapshot,updated_at:new Date().toISOString()}).eq('listing_id',id).eq('source_key',sourceKey);if(saved.error)throw saved.error;
 return reply({productId,synced:true});
 }
 if(old.data)return reply({error:'Previous creation unresolved; administrator must reconcile before retrying'},409);
 const options=new Map<string,Set<string>>();for(const v of snapshot.variants.nodes)for(const o of v.selectedOptions){if(!options.has(o.name))options.set(o.name,new Set());options.get(o.name)!.add(o.value);}
 const reserved=await db.from('ca_commerce_products').insert({listing_id:id,source_key:sourceKey,snapshot});if(reserved.error)return reply({error:'Import already started'},409);
 let result:Awaited<ReturnType<typeof post>>;
 try{result=await post('/admin/products',{...productFields,handle,external_id:handle,status:'draft',seller_ids:[seller.id],attributes:snapshot.variants.nodes.length > 1
          ? Array.from(options,([title,values])=>({
              title,
              type:'multi_select',
              is_variant_axis:true,
              values:Array.from(values)
            }))
          : [],variants:snapshot.variants.nodes.map(v=>({title:v.title,sku:v.sku||null,options:snapshot.variants.nodes.length > 1
          ? Object.fromEntries(v.selectedOptions.map(o=>[o.name,o.value]))
          : {},metadata:{ca_source_variant_id:v.id}}))});}catch(e){throw e;}
 const owned=await mercurFetch<{products:{id:string}[]}>(`/admin/products?id=${encodeURIComponent(result.product.id)}&seller_id=${encodeURIComponent(seller.id)}`);
 if(!owned.products.some(p=>p.id===result.product.id))return reply({error:'Seller assignment not verified; administrator must reconcile draft'},409);
 const saved=await db.from('ca_commerce_products').update({product_id:result.product.id}).eq('listing_id',id).eq('source_key',sourceKey);if(saved.error)throw saved.error;
 return reply({productId:result.product.id});
 }catch(e){console.error('Commerce draft operation',e instanceof Error?e.message.slice(0,200):'Database error');return reply({error:e instanceof ProductWriteError?e.message:'Commerce operation failed. Check server logs; do not retry unresolved creations.'},502);}
}
export const GET=run;export const POST=run;
