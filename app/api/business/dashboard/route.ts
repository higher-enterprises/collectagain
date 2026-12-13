import {createClient} from '@supabase/supabase-js';
import {NextRequest,NextResponse} from 'next/server';
import {getSeller,getSellerProducts} from '@/lib/mercur/sellers';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req:NextRequest){
 try{
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 const id=req.nextUrl.searchParams.get('listingId')??'';
 if(!token)return reply({},401);
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return reply({},400);
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,key=process.env.SUPABASE_SERVICE_ROLE_KEY!;
 const db=createClient(url,key,{auth:{persistSession:false}});
 const {data:{user},error}=await db.auth.getUser(token);if(error||!user)return reply({},401);
 const rep=await db.from('commercial_representatives').select('role').eq('listing_id',id).eq('user_id',user.id).maybeSingle();if(rep.error||!rep.data)return reply({},403);
 const claim=await db.from('business_claims').select('status,reviewed_at,reviewed_by').eq('listing_id',id).order('created_at',{ascending:false}).limit(1).maybeSingle();if(claim.error)return reply({},503);
 const status=claim.data?.status==='approved'&&claim.data.reviewed_at&&claim.data.reviewed_by?'approved':claim.data?.status==='pending'?'pending':claim.data?.status==='rejected'?'rejected':'unverified';
 if(status!=='approved'||rep.data.role!=='manager')return reply({status});
 try{const mapping=await db.from('mercur_business_connections').select('seller_id,state').eq('listing_id',id).maybeSingle();if(mapping.error||!mapping.data?.seller_id||mapping.data.state!=='connected')return reply({status});const seller=await getSeller(mapping.data.seller_id);if(seller.external_id!==id||seller.status!=='open')return reply({status});const inventory=await getSellerProducts(seller.id);return reply({status,marketplace:'connected',products:typeof inventory.count==='number'?inventory.count:undefined});}catch{return reply({status});}
 }catch{return reply({},503);}
}
