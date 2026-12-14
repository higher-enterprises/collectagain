import {createClient} from '@supabase/supabase-js';
import {NextRequest,NextResponse} from 'next/server';
import {mercurFetch} from '@/lib/mercur/client';
import {dealerConnection} from '@/lib/shopify/dealers';
import {shopifyFetch} from '@/lib/shopify';
import {createHash,createHmac,randomUUID} from 'node:crypto';
export const runtime='nodejs';
export const maxDuration=60;
type Variant={id:string;title:string;sku:string|null;price:{amount:string;currencyCode:string};quantityAvailable:number|null;selectedOptions:{name:string;value:string}[]};
type Product={publication?:'published'|'draft';category?:string;classification?:Record<string,string>;tags?:string[];id:string;title:string;description:string;images:{nodes:{url:string}[]};variants:{nodes:Variant[];pageInfo:{hasNextPage:boolean}}};
const fields=`id title description productType vendor tags categoryField:metafield(namespace:"collectible",key:"category"){value} yearField:metafield(namespace:"collectible",key:"year"){value} catalogIdField:metafield(namespace:"collectible",key:"catalog_id"){value} images(first:50){nodes{url} pageInfo{hasNextPage}} variants(first:100){nodes{id title sku price{amount currencyCode} availableForSale selectedOptions{name value}} pageInfo{hasNextPage}}`;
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
async function post(path:string,body:unknown){
 const base=process.env.MERCUR_BACKEND_URL,key=process.env.MERCUR_SECRET_API_KEY;
 if(!base||!key)throw new Error('Mercur configuration missing');
 const r=await fetch(base.replace(/\/$/,'')+path,{method:'POST',headers:{Authorization:`Basic ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok){const detail=await r.json().catch(()=>({}));const msg=typeof detail.message==='string'?detail.message.slice(0,350):'Request rejected';console.error('Mercur product write',r.status,msg);throw new ProductWriteError(r.status,r.status===400||r.status===422?`Mercur validation (${r.status}): ${msg}`:`Mercur product write failed (${r.status})`);}
 return await r.json() as {product:{id:string;handle:string;metadata?:Record<string,unknown>}};
}
// Publish only after a seller-scoped offer exists. Never recreate an existing offer.
async function publishProduct(productId:string,sellerId:string,snapshot:Product){
 const settings=JSON.parse(process.env.MERCUR_SELLER_FULFILLMENT_JSON||'{}')[sellerId] as {shippingProfileId:string;stockLocationId:string;salesChannelId:string}|undefined;
 if(!settings?.shippingProfileId||!settings.stockLocationId||!settings.salesChannelId)throw new ProductWriteError(409,'Draft saved. Configure the seller shipping profile, stock location and marketplace sales channel before publishing.');
 if(snapshot.id.startsWith('gid://shopify/'))throw new ProductWriteError(409,'Draft saved. Shopify inventory synchronization must be configured before publishing imported inventory.');
 const product=await mercurFetch<{product:{variants:{id:string;metadata?:Record<string,unknown>}[]}}>(`/admin/products/${encodeURIComponent(productId)}?fields=id,*variants`);
 const offers=[];
 for(const v of snapshot.variants.nodes){
 const variant=product.product.variants.find(x=>x.metadata?.ca_source_variant_id===v.id)??(snapshot.variants.nodes.length===1&&product.product.variants.length===1?product.product.variants[0]:undefined);
 const amount=Number(v.price.amount),quantity=v.quantityAvailable;
 if(!variant||!Number.isFinite(amount)||amount<=0||v.price.currencyCode.toUpperCase()!=='USD'||quantity===null||!Number.isSafeInteger(quantity)||quantity<0)throw new ProductWriteError(400,'Draft saved. A positive USD price and known inventory are required.');
 const sku=v.sku?.trim()||`CA-${variant.id}`;
 const existing=await mercurFetch<{offers:{id:string;sku:string;prices:{amount:number;currency_code:string}[]}[]}>(`/admin/offers?seller_id=${encodeURIComponent(sellerId)}&variant_id=${encodeURIComponent(variant.id)}&limit=2`);
 if(existing.offers.length)throw new ProductWriteError(409,'Draft saved. An existing offer requires reconciliation before publication; no duplicate offer was created.');
 offers.push({sku,variant_id:variant.id,shipping_profile_id:settings.shippingProfileId,prices:[{amount,currency_code:'usd'}],inventory_items:[{sku,title:snapshot.title,required_quantity:1,stock_levels:[{location_id:settings.stockLocationId,stocked_quantity:quantity}]}]});
 }
 await mercurFetch('/admin/offers/batch',{method:'POST',body:JSON.stringify({seller_id:sellerId,offers})});
 await post(`/admin/products/${encodeURIComponent(productId)}`,{status:'published',sales_channels:[{id:settings.salesChannelId}]});
 snapshot.publication='published';
}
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
 const connection=await db.from('mercur_business_connections').select('seller_id,state').eq('listing_id',id).single();
 if(connection.error||connection.data.state!=='connected')return reply({error:'Activate marketplace first'},409);
 const sellerId=connection.data.seller_id;
 if(!sellerId)return reply({error:'Seller unavailable'},403);
 const shop=await dealerConnection(id);
 if(req.method==='GET'){
 const rows=await db.from('ca_commerce_products').select('*').eq('listing_id',id).order('updated_at',{ascending:false});if(rows.error)throw rows.error;
 if(req.nextUrl.searchParams.get('source')==='shopify'){
 if(!shop)return reply({error:'Connect Shopify first'},409);
 const detailId=req.nextUrl.searchParams.get('product');
 if(detailId){if(!/^gid:\/\/shopify\/Product\/\d+$/.test(detailId))return reply({error:'Invalid Shopify ID'},400);const detail=await importShopifyFetch<{product:Product|null}>(`query($id:ID!){product(id:$id){${fields}}}`,{id:detailId},shop);return reply(detail);}
 const cursor=req.nextUrl.searchParams.get('cursor');
 const result=await importShopifyFetch<{products:{nodes:{id:string;title:string;featuredImage:{url:string}|null;availableForSale:boolean;priceRange:{minVariantPrice:{amount:string;currencyCode:string}}}[];pageInfo:{hasNextPage:boolean;endCursor:string|null}}}>(`query($cursor:String){products(first:24,after:$cursor){nodes{${browseFields}} pageInfo{hasNextPage endCursor}}}`,{cursor},shop);
 return reply({...result.products,nodes:result.products.nodes.map(p=>({...p,sourceKey:`shopify:${shop.domain}:${p.id}`}))});
 }
 return reply({products:rows.data,shopify:!!shop});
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
 const row=await db.from('ca_commerce_products').select('*').eq('listing_id',id).eq('source_key',String(body.sourceKey)).single();
 if(row.error||!row.data?.product_id)return reply({error:'Unresolved product requires reconciliation'},409);
 const productId=String(row.data.product_id);let owned=false;
 for(let offset=0;;offset+=50){const page=await mercurFetch<{products:{id:string}[];count:number}>(`/admin/sellers/${encodeURIComponent(sellerId)}/products?limit=50&offset=${offset}`);if(page.products.some(p=>p.id===productId)){owned=true;break;}if(!page.products.length||offset+50>=page.count)break;}
 const current=await mercurFetch<{product:{status:string;metadata?:Record<string,unknown>}}>(`/admin/products/${encodeURIComponent(productId)}?fields=id,status,metadata`);
 if(!owned||current.product.status!=='draft'||current.product.metadata?.ca_listing_id!==id||current.product.metadata?.ca_source_key!==body.sourceKey)return reply({error:'Only owned drafts may be changed here'},409);
 if(body.action==='delete'){await mercurFetch(`/admin/products/${encodeURIComponent(productId)}`,{method:'DELETE'});const removed=await db.from('ca_commerce_products').delete().eq('listing_id',id).eq('source_key',body.sourceKey);if(removed.error)throw removed.error;return reply({deleted:true});}
 const snapshot=row.data.snapshot as Product;
 if(typeof body.title!=='string'||!body.title.trim()||body.title.length>250)return reply({error:'Invalid title'},400);
 const media=body.images??[];if(!Array.isArray(media)||media.length>12||media.some((m:{url:string;proof:string})=>!m||typeof m.url!=='string'||(!snapshot.images.nodes.some(x=>x.url===m.url)&&(!keyForMedia()||m.proof!==createHmac('sha256',keyForMedia()).update(id+'\n'+m.url).digest('hex')))))return reply({error:'Invalid images'},400);
 snapshot.title=body.title.trim();snapshot.description=String(body.description??'').slice(0,20000);snapshot.images={nodes:media.map((m:{url:string})=>({url:m.url}))};snapshot.category=String(body.category??'').slice(0,100);snapshot.classification=cleanClassification(body.classification);
 await post(`/admin/products/${encodeURIComponent(productId)}`,{title:snapshot.title,description:snapshot.description,images:snapshot.images.nodes,thumbnail:snapshot.images.nodes[0]?.url??null,metadata:{...current.product.metadata,ca_category:snapshot.category,ca_classification:snapshot.classification}});
 const saved=await db.from('ca_commerce_products').update({snapshot,updated_at:new Date().toISOString()}).eq('listing_id',id).eq('source_key',body.sourceKey);if(saved.error)throw saved.error;if(body.publish===true){await publishProduct(productId,sellerId,snapshot);const published=await db.from('ca_commerce_products').update({snapshot}).eq('listing_id',id).eq('source_key',body.sourceKey);if(published.error)throw published.error;}return reply({productId,publication:snapshot.publication??'draft'});
 }
 if(!['create','import','sync'].includes(body.action))return reply({error:'Invalid action'},400);
 let sourceKey:string;let snapshot:Product;let domain:string|null=null;
 if(body.action==='create'){
 if(typeof body.title!=='string'||!body.title.trim()||body.title.length>250||typeof body.requestId!=='string'||!/^[a-f0-9-]{36}$/i.test(body.requestId))return reply({error:'Invalid title or request ID'},400);
 const price=Number(body.price);if(!Number.isFinite(price)||price<0||!Number.isSafeInteger(Number(body.quantity))||Number(body.quantity)<0)return reply({error:'Invalid price or quantity'},400);
 const media=body.images??[];
 if(!Array.isArray(media)||media.length>12||media.some((m: {url?:unknown;proof?:unknown})=>!m||typeof m.url!=='string'||typeof m.proof!=='string'||!keyForMedia()||m.proof!==createHmac('sha256',keyForMedia()).update(id+'\n'+m.url).digest('hex')))return reply({error:'Invalid product images'},400);
 sourceKey='native:'+body.requestId;
 snapshot={id:sourceKey,title:body.title.trim(),description:String(body.description??'').slice(0,20000),images:{nodes:media.map((m:{url:string})=>({url:m.url}))},variants:{nodes:[{id:sourceKey,title:'Default',sku:String(body.sku??'').slice(0,200),price:{amount:price.toFixed(2),currencyCode:'USD'},quantityAvailable:Number(body.quantity),selectedOptions:[{name:'Title',value:'Default'}]}],pageInfo:{hasNextPage:false}}};
 }else{
 if(!shop||typeof body.shopifyId!=='string'||!/^gid:\/\/shopify\/Product\/\d+$/.test(body.shopifyId))return reply({error:'Invalid Shopify product'},400);
 domain=shop.domain;sourceKey=`shopify:${domain}:${body.shopifyId}`;
 const result=await importShopifyFetch<{product:Product|null}>(`query($id:ID!){product(id:$id){${fields}}}`,{id:body.shopifyId},shop);
 if(!result.product)return reply({error:'Product unavailable through Shopify Storefront API'},404);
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
 const handle='ca-'+createHash('sha256').update(id+':'+sourceKey).digest('hex').slice(0,40);
 const old=await db.from('ca_commerce_products').select('*').eq('listing_id',id).eq('source_key',sourceKey).maybeSingle();if(old.error)throw old.error;
 if(old.data?.product_id&&body.action!=='sync')return reply({productId:old.data.product_id,existing:true,publication:(old.data.snapshot as Product).publication??'draft'});
 if(body.action==='sync'&&!old.data?.product_id)return reply({error:'Import first'},409);
 const metadata={ca_listing_id:id,ca_source_key:sourceKey,ca_shopify_domain:domain,ca_source_variants:snapshot.variants.nodes,ca_category:snapshot.category??null,ca_classification:snapshot.classification??{}};
 const productFields={title:snapshot.title,description:snapshot.description,images:snapshot.images.nodes.map(x=>({url:x.url})),thumbnail:snapshot.images.nodes[0]?.url??null,metadata};
 if(old.data?.product_id){
 const productId=old.data.product_id;
 let ownsProduct=false;
 for(let offset=0;;offset+=50){
 const page=await mercurFetch<{products:{id:string}[];count:number}>(`/admin/sellers/${encodeURIComponent(sellerId)}/products?limit=50&offset=${offset}`);
 if(page.products.some(p=>p.id===productId)){ownsProduct=true;break;}
 if(!page.products.length||offset+50>=page.count)break;
 }
 const current=await mercurFetch<{product:{status:string;metadata?:Record<string,unknown>}}>(`/admin/products/${encodeURIComponent(productId)}?fields=id,status,metadata`);
 if(!ownsProduct||current.product.metadata?.ca_listing_id!==id||current.product.metadata?.ca_source_key!==sourceKey||current.product.status!=='draft')return reply({error:'Draft ownership check failed'},409);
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
 try{result=await post('/admin/products',{...productFields,handle,external_id:handle,status:'draft',seller_ids:[sellerId],attributes:snapshot.variants.nodes.length > 1
          ? Array.from(options,([title,values])=>({
              title,
              type:'multi_select',
              is_variant_axis:true,
              values:Array.from(values)
            }))
          : [],variants:snapshot.variants.nodes.map(v=>({title:v.title,sku:v.sku||null,options:snapshot.variants.nodes.length > 1
          ? Object.fromEntries(v.selectedOptions.map(o=>[o.name,o.value]))
          : {},metadata:{ca_source_variant_id:v.id}}))});}catch(e){throw e;}
 const saved=await db.from('ca_commerce_products').update({product_id:result.product.id}).eq('listing_id',id).eq('source_key',sourceKey);if(saved.error)throw saved.error;
 if(body.publish===true){await publishProduct(result.product.id,sellerId,snapshot);const published=await db.from('ca_commerce_products').update({snapshot}).eq('listing_id',id).eq('source_key',sourceKey);if(published.error)throw published.error;}
 return reply({productId:result.product.id,publication:snapshot.publication??'draft'});
 }catch(e){if(e instanceof ShopifyImportError)return reply({error:e.message},502);console.error('Commerce draft operation',e instanceof Error?e.message.slice(0,200):'Database error');return reply({error:e instanceof ProductWriteError?e.message:'Commerce operation failed. Check server logs; do not retry unresolved creations.'},502);}
}
export const GET=run;export const POST=run;
