import {createClient} from '@supabase/supabase-js';
import {NextRequest,NextResponse} from 'next/server';
import {dealerConnection} from '@/lib/shopify/dealers';
import {shopifyFetch} from '@/lib/shopify';
import {createHash,createHmac,randomUUID} from 'node:crypto';
export const runtime='nodejs';
export const maxDuration=60;
type Variant={id:string;title:string;sku:string|null;price:{amount:string;currencyCode:string};quantityAvailable:number|null;selectedOptions:{name:string;value:string}[]};
type Product={handle?:string;onlineStoreUrl?:string|null;availableForSale?:boolean;publication?:'published'|'draft';category?:string;classification?:Record<string,string>;tags?:string[];id:string;title:string;description:string;images:{nodes:{url:string}[]};variants:{nodes:Variant[];pageInfo:{hasNextPage:boolean}}};
const fields=`id handle onlineStoreUrl availableForSale title description productType vendor tags categoryField:metafield(namespace:"collectible",key:"category"){value} yearField:metafield(namespace:"collectible",key:"year"){value} catalogIdField:metafield(namespace:"collectible",key:"catalog_id"){value} images(first:50){nodes{url} pageInfo{hasNextPage}} variants(first:100){nodes{id title sku price{amount currencyCode} availableForSale selectedOptions{name value}} pageInfo{hasNextPage}}`;
const browseFields=`id title featuredImage{url} availableForSale priceRange{minVariantPrice{amount currencyCode}}`;
class ShopifyImportError extends Error {}
async function importShopifyFetch<T>(...args:Parameters<typeof shopifyFetch>):Promise<T>{
 try{return await shopifyFetch<T>(...args);}catch(e){
 console.error('Shopify importer:',e instanceof Error?e.message.slice(0,1000):'Unknown error');
 throw new ShopifyImportError('Unable to retrieve Shopify inventory. Check the connected store permissions and server logs.');
 }
}
const keyForMedia=()=>process.env.CLOUDINARY_API_SECRET!;
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status});
class ProductWriteError extends Error {constructor(public status:number,message:string){super(message);}}
function safeUrl(value:unknown){try{const u=new URL(String(value));return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
function cleanClassification(value:unknown):Record<string,string>{return value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.entries(value).slice(0,40).filter(([k,v])=>k.length<=80&&typeof v==='string').map(([k,v])=>[k,String(v).slice(0,500)])):{};}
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
 const shop=await dealerConnection(id);
 if(req.method==='GET'){
 const rows=await db.from('ca_dealer_inventory').select('*').eq('listing_id',id).order('updated_at',{ascending:false});if(rows.error)throw rows.error;
 if(req.nextUrl.searchParams.get('source')==='shopify'){
 if(!shop)return reply({error:'Connect Shopify first'},409);
 const detailId=req.nextUrl.searchParams.get('product');
 if(detailId){if(!/^gid:\/\/shopify\/Product\/\d+$/.test(detailId))return reply({error:'Invalid Shopify ID'},400);const detail=await importShopifyFetch<{product:Product|null}>(`query($id:ID!){product(id:$id){${fields}}}`,{id:detailId},shop);return reply(detail);}
 const cursor=req.nextUrl.searchParams.get('cursor');
 const result=await importShopifyFetch<{products:{nodes:{id:string;title:string;featuredImage:{url:string}|null;availableForSale:boolean;priceRange:{minVariantPrice:{amount:string;currencyCode:string}}}[];pageInfo:{hasNextPage:boolean;endCursor:string|null}}}>(`query($cursor:String){products(first:24,after:$cursor){nodes{${browseFields}} pageInfo{hasNextPage endCursor}}}`,{cursor},shop);
 return reply({...result.products,nodes:result.products.nodes.map(p=>({...p,sourceKey:`shopify:${shop.domain}:${p.id}`}))});
 }
 return reply({products:rows.data.map(r=>({...r,product_id:r.id,snapshot:{...r.snapshot,forSale:r.for_sale,tradeable:r.tradeable,purchaseUrl:r.purchase_url,publication:r.published?'published':'draft'}})),shopify:!!shop});
 }
 if(req.headers.get('content-type')?.startsWith('multipart/form-data')){
 const form=await req.formData(); const file=form.get('file');
 if(!(file instanceof File)||file.size>4*1024*1024||!file.size||!['image/jpeg','image/png','image/webp'].includes(file.type))return reply({error:'Choose an image up to 4 MB'},400);
 const bytes=Buffer.from(await file.arrayBuffer());
 if(!(bytes[0]===255&&bytes[1]===216&&bytes[2]===255 || bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'))return reply({error:'Invalid image'},400);
 const cloud=process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,key=process.env.CLOUDINARY_API_KEY,secret=process.env.CLOUDINARY_API_SECRET;
 if(!cloud||!key||!secret)return reply({error:'Image storage unavailable'},503);
 const params={public_id:`collectagain/products/${id}/${randomUUID()}`,timestamp:String(Math.floor(Date.now()/1000)),overwrite:'false',allowed_formats:'jpg,jpeg,png,webp'};
 const upload=new FormData();Object.entries(params).forEach(([k,v])=>upload.append(k,v));upload.append('file',file);upload.append('api_key',key);upload.append('signature',createHash('sha1').update(Object.entries(params).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('&')+secret).digest('hex'));
 const r=await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`,{method:'POST',body:upload,signal:AbortSignal.timeout(25000)});if(!r.ok)return reply({error:'Image upload failed'},502);
 const asset=await r.json();const imageUrl=String(asset.secure_url);return reply({url:imageUrl,proof:createHmac('sha256',keyForMedia()).update(id+'\n'+imageUrl).digest('hex')});
 }
 const body=await req.json();
 if(body.action==='edit'||body.action==='delete'){
 const row=await db.from('ca_dealer_inventory').select('*').eq('listing_id',id).eq('source_key',String(body.sourceKey)).single();
 if(row.error||!row.data)return reply({error:'Inventory item not found'},404);
 if(body.action==='delete'){const removed=await db.from('ca_dealer_inventory').update({published:false,for_sale:false,tradeable:false}).eq('id',row.data.id);if(removed.error)throw removed.error;return reply({deleted:true});}
 const snapshot=row.data.snapshot as Product;
 const imported=row.data.source_key.startsWith('shopify:');
 if(!imported){
 if(typeof body.title!=='string'||!body.title.trim()||body.title.length>250)return reply({error:'Invalid title'},400);
 const media=body.images??[];if(!Array.isArray(media)||media.length>12||media.some((m:{url:string;proof:string})=>!m||typeof m.url!=='string'||(!snapshot.images.nodes.some(x=>x.url===m.url)&&(!keyForMedia()||m.proof!==createHmac('sha256',keyForMedia()).update(id+'\n'+m.url).digest('hex')))))return reply({error:'Invalid images'},400);
 const price=Number(body.price),quantity=Number(body.quantity);if(!Number.isFinite(price)||price<0||!Number.isSafeInteger(quantity)||quantity<0)return reply({error:'Invalid price or quantity'},400);
 snapshot.title=body.title.trim();snapshot.description=String(body.description??'').slice(0,20000);snapshot.images={nodes:media.map((m:{url:string})=>({url:m.url}))};snapshot.variants.nodes[0]={...snapshot.variants.nodes[0],sku:String(body.sku??''),price:{amount:price.toFixed(2),currencyCode:'USD'},quantityAvailable:quantity};
 }
 snapshot.category=String(body.category??'').slice(0,100);snapshot.classification=cleanClassification(body.classification);
 const purchaseUrl=imported?row.data.purchase_url:safeUrl(body.purchaseUrl);
 if(body.forSale===true&&!purchaseUrl)return reply({error:'An external purchase URL is required. Refresh imported inventory first.'},400);
 const saved=await db.from('ca_dealer_inventory').update({snapshot,for_sale:body.forSale===true,tradeable:body.tradeable===true,purchase_url:purchaseUrl,published:body.publish===true,source_available:imported?row.data.source_available:(snapshot.variants.nodes[0].quantityAvailable??0)>0,updated_at:new Date().toISOString()}).eq('id',row.data.id);if(saved.error)throw saved.error;return reply({publication:body.publish?'published':'draft'});
 }
 if(!['create','import','sync'].includes(body.action))return reply({error:'Invalid action'},400);
 let sourceKey:string;let snapshot:Product;
 if(body.action==='create'){
 if(typeof body.title!=='string'||!body.title.trim()||body.title.length>250||typeof body.requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(body.requestId))return reply({error:'Invalid title or request ID'},400);
 const price=Number(body.price);if(!Number.isFinite(price)||price<0||!Number.isSafeInteger(Number(body.quantity))||Number(body.quantity)<0)return reply({error:'Invalid price or quantity'},400);
 const media=body.images??[];
 if(!Array.isArray(media)||media.length>12||media.some((m: {url?:unknown;proof?:unknown})=>!m||typeof m.url!=='string'||typeof m.proof!=='string'||!keyForMedia()||m.proof!==createHmac('sha256',keyForMedia()).update(id+'\n'+m.url).digest('hex')))return reply({error:'Invalid product images'},400);
 sourceKey='native:'+body.requestId;
 snapshot={id:sourceKey,title:body.title.trim(),description:String(body.description??'').slice(0,20000),images:{nodes:media.map((m:{url:string})=>({url:m.url}))},variants:{nodes:[{id:sourceKey,title:'Default',sku:String(body.sku??'').slice(0,200),price:{amount:price.toFixed(2),currencyCode:'USD'},quantityAvailable:Number(body.quantity),selectedOptions:[{name:'Title',value:'Default'}]}],pageInfo:{hasNextPage:false}}};
 }else{
 if(!shop||typeof body.shopifyId!=='string'||!/^gid:\/\/shopify\/Product\/\d+$/.test(body.shopifyId))return reply({error:'Invalid Shopify product'},400);
 sourceKey=`shopify:${shop.domain}:${body.shopifyId}`;
 if(body.sourceKey&&body.sourceKey!==sourceKey)return reply({error:'Item belongs to a different Shopify connection'},409);
 const result=await importShopifyFetch<{product:Product|null}>(`query($id:ID!){product(id:$id){${fields}}}`,{id:body.shopifyId},shop);
 if(!result.product){
 if(body.action==='sync'){
 const unavailable=await db.from('ca_dealer_inventory').update({source_available:false,updated_at:new Date().toISOString()}).eq('listing_id',id).eq('source_key',sourceKey);
 if(unavailable.error)throw unavailable.error;
 return reply({unavailable:true});
 }
 return reply({error:'Product unavailable through Shopify Storefront API'},404);
 }
 snapshot=result.product;
 // Exact inventory is optional under Storefront permissions. Never infer a quantity from availability.
 snapshot.variants.nodes=snapshot.variants.nodes.map(v=>({...v,quantityAvailable:null}));
 try{
 const stock=await shopifyFetch<{product:{variants:{nodes:{id:string;quantityAvailable:number|null}[]}}|null}>(`query($id:ID!){product(id:$id){variants(first:100){nodes{id quantityAvailable}}}}`,{id:body.shopifyId},shop);
 const quantities=new Map(stock.product?.variants.nodes.map(v=>[v.id,v.quantityAvailable])??[]);
 snapshot.variants.nodes=snapshot.variants.nodes.map(v=>({...v,quantityAvailable:quantities.get(v.id)??null}));
 }catch{console.warn('Shopify exact stock unavailable; preserving unknown quantities');}
 if((snapshot.images as {pageInfo?:{hasNextPage:boolean}}).pageInfo?.hasNextPage)return reply({error:'Product exceeds the 50-image import limit'},422);
 if(snapshot.variants.pageInfo.hasNextPage)return reply({error:'More than 100 variants: import not supported in this test'},422);
 }
 if(body.action==='create'){snapshot.category=String(body.category??'').slice(0,100);snapshot.classification=cleanClassification(body.classification);}
 const old=await db.from('ca_dealer_inventory').select('*').eq('listing_id',id).eq('source_key',sourceKey).maybeSingle();if(old.error)throw old.error;
 if(!old.data&&body.action==='sync')return reply({error:'Import this product before syncing'},404);
 if(old.data&&body.action!=='sync')return reply({productId:old.data.id,existing:true});
 const imported=sourceKey.startsWith('shopify:');
 const purchaseUrl=imported?safeUrl(snapshot.onlineStoreUrl):safeUrl(body.purchaseUrl);
 if(!imported&&body.forSale===true&&!purchaseUrl)return reply({error:'External purchase URL required'},400);
 if(old.data){snapshot.category=old.data.snapshot.category;snapshot.classification=old.data.snapshot.classification;}
 const record={listing_id:id,source_key:sourceKey,snapshot,purchase_url:purchaseUrl,source_available:imported?snapshot.availableForSale===true:(snapshot.variants.nodes[0].quantityAvailable??0)>0,updated_at:new Date().toISOString()};
 const saved=old.data?await db.from('ca_dealer_inventory').update(record).eq('id',old.data.id).select('id,published').single():await db.from('ca_dealer_inventory').insert({...record,for_sale:imported?!!purchaseUrl:body.forSale===true,tradeable:imported||body.tradeable===true,published:imported||body.publish===true}).select('id,published').single();
 if(saved.error)throw saved.error;return reply({productId:saved.data.id,publication:saved.data.published?'published':'draft'});
 }catch(e){console.error('Dealer inventory operation',e instanceof Error?e.message:'Database error');return reply({error:e instanceof ShopifyImportError?e.message:'Inventory operation failed'},502);}
}
export const GET=run;export const POST=run;
