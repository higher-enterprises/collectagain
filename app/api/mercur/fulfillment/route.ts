import {mercurFetch} from '@/lib/mercur/client';
import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status});
async function handle(req:NextRequest){
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:'Sign in required'},401);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;
 const auth=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:{user}}=await auth.auth.getUser(token);
 if(!user?.email_confirmed_at)return reply({error:'Verified sign in required'},401);
 const body=req.method==='POST'?await req.json():null;
 const id=String(body?.listingId??req.nextUrl.searchParams.get('listingId')??'');
 if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return reply({error:'Invalid business'},400);
 const manager=await auth.rpc('ca_business_manager',{l:id});
 if(manager.error||manager.data!==true)return reply({error:'Manager access required'},403);
 const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false}});
 const claim=await db.from('business_claims').select('id').eq('listing_id',id).eq('status','approved').not('reviewed_at','is',null).not('reviewed_by','is',null).or('proof_path.not.is.null,review_note.like.Administrator attested evidence review: *').limit(1);
 if(claim.error||!claim.data?.length)return reply({error:'Approved business required'},403);
 const listing=await db.from('directory_listings').select('id').eq('id',id).eq('published',true).eq('is_demo',false).single();
 if(listing.error||!listing.data)return reply({error:'Business unavailable'},403);
 const config=await db.from('mercur_business_connections').select('commerce_ready,stock_location_id,shipping_profile_id,service_zone_id,provisioned_at,seller_id,fulfillment_provider_id').eq('listing_id',id).eq('state','connected').maybeSingle();
 if(config.error)throw config.error;
 if(!config.data)return reply({error:'Activate marketplace first'},409);
 if(req.method==='POST' && body.action==='activate'){
  const c=config.data;
  if(!c.commerce_ready||!c.service_zone_id||!c.shipping_profile_id||!c.fulfillment_provider_id)return reply({error:'Configure fulfillment first'},409);
  const secret=process.env.CA_PROVISIONING_SECRET;if(!secret)throw Error('Provisioning secret missing');
  const rate=await db.from('ca_shipping_rate_drafts').select('*').eq('listing_id',id).eq('id',body.id).single();if(rate.error)throw rate.error;
  if(!rate.data.mercur_shipping_option_id){
   const lock=await db.from('ca_shipping_rate_drafts').update({activation_started_at:new Date().toISOString()}).eq('listing_id',id).eq('id',body.id).is('activation_started_at',null).select('id');if(lock.error)throw lock.error;
   // Retry uses the same immutable rate identifier on Mercur.
   const result=await mercurFetch<{shipping_option_id:string}>('/admin/ca-shipping-rate',{method:'POST',headers:{'x-ca-provisioning-secret':secret},body:JSON.stringify({seller_id:c.seller_id,listing_id:id,rate_id:rate.data.id,name:rate.data.name,amount_cents:rate.data.amount_cents,service_zone_id:c.service_zone_id,shipping_profile_id:c.shipping_profile_id,provider_id:c.fulfillment_provider_id})});
   if(!result.shipping_option_id)throw Error('Missing shipping option');
   const saved=await db.from('ca_shipping_rate_drafts').update({mercur_shipping_option_id:result.shipping_option_id}).eq('listing_id',id).eq('id',body.id);if(saved.error)throw saved.error;
  }
 }else if(req.method==='POST'){
  const name=String(body.name??'').trim(); const cents=body.amount_cents;
  if(!name||name.length>100||!Number.isSafeInteger(cents)||cents<0||cents>1000000)return reply({error:'Invalid rate'},400);
  if(!config.data.commerce_ready)return reply({error:'Configure fulfillment first'},409);
  if(body.action==='delete'){
   const deleted=await db.from('ca_shipping_rate_drafts').delete().eq('listing_id',id).eq('id',body.id).is('activation_started_at',null).select('id');if(deleted.error)throw deleted.error;if(!deleted.data?.length)return reply({error:'Rate locked or unavailable'},409);
  }else if(body.action==='save'){
   const values={name,amount_cents:cents};
   const saved=body.id?await db.from('ca_shipping_rate_drafts').update(values).eq('listing_id',id).eq('id',body.id).is('activation_started_at',null).select('id'):await db.from('ca_shipping_rate_drafts').insert({...values,listing_id:id});if(saved.error)throw saved.error;if(body.id&&!saved.data?.length)return reply({error:'Rate locked or unavailable'},409);
  }else return reply({error:'Invalid action'},400);
 }
 const rates=await db.from('ca_shipping_rate_drafts').select('id,name,amount_cents,mercur_shipping_option_id,activation_started_at').eq('listing_id',id).order('created_at');if(rates.error)throw rates.error;
 return reply({configuration:config.data,rates:rates.data});
}
export async function GET(req:NextRequest){try{return await handle(req)}catch(e){console.error('Fulfillment',e);return reply({error:'Unable to load fulfillment'},500)}}
export async function POST(req:NextRequest){try{return await handle(req)}catch(e){console.error('Fulfillment',e);return reply({error:'Unable to save fulfillment'},500)}}
