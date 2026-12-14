import {createClient} from '@supabase/supabase-js';
import {NextRequest,NextResponse} from 'next/server';
import {findSellerByHandle,getSeller,createSeller,approveSeller,getSellerProducts} from '@/lib/mercur/sellers';
export const runtime='nodejs';
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status});
async function run(req:NextRequest){
 try{
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:'Sign in required'},401);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,key=process.env.SUPABASE_SERVICE_ROLE_KEY!;
 if(!url||!anon||!key) return reply({error:'Server configuration missing'},503);
 const auth=createClient(url,anon,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:{user},error:authError}=await auth.auth.getUser(token);
 if(authError||!user)return reply({error:'Sign in required'},401);
 const id=req.nextUrl.searchParams.get('listingId')??'';
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return reply({error:'Invalid business'},400);
 const manager=await auth.rpc('ca_business_manager',{l:id});
 if(manager.error||manager.data!==true)return reply({error:'Manager access required'},403);
 const db=createClient(url,key,{auth:{persistSession:false}});
 const claim=await db.from('business_claims').select('id').eq('listing_id',id).eq('status','approved').not('reviewed_at','is',null).not('reviewed_by','is',null).or('proof_path.not.is.null,review_note.like.Administrator attested evidence review: *').limit(1);
 if(claim.error)throw claim.error;
 if(!claim.data?.length)return reply({error:'Documented business approval required'},403);
 const listing=await db.from('directory_listings').select('id,name').eq('id',id).eq('published',true).eq('is_demo',false).single();
 if(listing.error)throw listing.error;
 const read=await db.from('mercur_business_connections').select('*').eq('listing_id',id).maybeSingle();
 if(read.error)throw read.error;
 const row=read.data;
 const handle=`ca-${id}`;
 if(req.method==='GET'){
 if(!row?.seller_id)return reply({state:row?.state??'not_connected'});
 const seller={id:row.seller_id,name:listing.data.name,status:row.state==='connected'?'open':row.state};
 return reply({state:row.state,seller,inventory:await getSellerProducts(row.seller_id)});
 }
 if(row?.state==='connected'&&row.seller_id)return reply({state:row.state,seller:{id:row.seller_id,name:listing.data.name,status:'open'}});
 if(!user.email||!user.email_confirmed_at)return reply({error:'Verified email required'},403);
 // A durable reservation prevents concurrent creation. An ambiguous failure is never retried automatically.
 if(!row){
 const lock=await db.from('mercur_business_connections').insert({listing_id:id,state:'pending'});
 if(lock.error)return reply({error:'Activation already started. Refresh.'},409);
 }
 let seller=row?.seller_id?await getSeller(row.seller_id):null;
 if(!seller){
 const matches=await findSellerByHandle(handle);
 if(matches.length>1||matches.some(s=>s.external_id!==id))throw new Error('Seller collision');
 seller=matches[0]??null;
 if(!seller&&row)return reply({error:'Previous activation unresolved. Administrator must reconcile before retrying.'},409);
 if(!seller)seller=await createSeller({name:listing.data.name,handle,email:user.email,external_id:id,currency_code:'usd',member:{email:user.email}});
 }
 if(seller.external_id!==id)throw new Error('Mapping mismatch');
 const saved=await db.from('mercur_business_connections').update({seller_id:seller.id,updated_at:new Date().toISOString()}).eq('listing_id',id);
 if(saved.error)throw saved.error;
 // Do not override suspension or termination.
 if(seller.status!=='open'&&!seller.approved_at&&['pending','pending_approval'].includes(seller.status))seller=await approveSeller(seller.id);
 const state=seller.status==='open'?'connected':'pending';
 const updated=await db.from('mercur_business_connections').update({state,updated_at:new Date().toISOString()}).eq('listing_id',id);
 if(updated.error)throw updated.error;
 return reply({state,seller});
 }catch(error){console.error('Mercur business operation failed',error instanceof Error?error.message:'Database operation failed');return reply({error:'Marketplace operation failed. Refresh or contact administration.'},502);}
}
export const GET=run;
export const POST=run;
