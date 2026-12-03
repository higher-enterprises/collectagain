import {createClient} from '@supabase/supabase-js';
import {StreamChat} from 'stream-chat';
import {createHash} from 'node:crypto';
import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const fail=(status:number)=>NextResponse.json({error:'Attachment unavailable.'},{status,headers});
async function authorize(req:Request,cid:string){
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token||!/^messaging:[\w!\-]+$/.test(cid))return null;
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false}});
 const {data:{user}}=await db.auth.getUser(token);if(!user)return null;
 const chat=StreamChat.getInstance(process.env.NEXT_PUBLIC_STREAM_API_KEY!,process.env.STREAM_API_SECRET!);
 const channel=chat.channel('messaging',cid.slice(10));
 const members=await channel.queryMembers({id:{$in:[user.id]}});
 if(!members.members.some(m=>m.user_id===user.id))return null;
 return {user,admin:createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false}})};
}
export async function POST(req:Request){try{
 const {cid,id}=await req.json();if(typeof id!=='string'||typeof cid!=='string')return fail(400);
 const a=await authorize(req,cid);if(!a)return fail(403);
 const {data}=await a.admin.from('collector_media_assets').select('id').eq('id',id).eq('owner_id',a.user.id).eq('resource_type','image').maybeSingle();if(!data)return fail(404);
 const {error}=await a.admin.from('chat_media_grants').insert({asset_id:id,cid,owner_id:a.user.id});if(error)return fail(409);
 return NextResponse.json({id},{headers});
}catch{return fail(503);}}
export async function GET(req:Request){try{
 const q=new URL(req.url).searchParams;const cid=q.get('cid')||'',id=q.get('id')||'';
 const a=await authorize(req,cid);if(!a)return fail(403);
 const {data:g}=await a.admin.from('chat_media_grants').select('asset_id').eq('cid',cid).eq('asset_id',id).maybeSingle();if(!g)return fail(404);
 const {data}=await a.admin.from('collector_media_assets').select('public_id,format').eq('id',id).maybeSingle();if(!data)return fail(404);
 const p:Record<string,string>={public_id:data.public_id,format:data.format,type:'authenticated',timestamp:String(Math.floor(Date.now()/1000))};
 const signature=createHash('sha1').update(Object.keys(p).sort().map(k=>`${k}=${p[k]}`).join('&')+process.env.CLOUDINARY_API_SECRET!).digest('hex');
 const r=await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME!)}/image/download?${new URLSearchParams({...p,signature,api_key:process.env.CLOUDINARY_API_KEY!})}`,{cache:'no-store'});
 if(!r.ok||!r.body)return fail(502);
 const mime:Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
 return new Response(r.body,{headers:{...headers,'Content-Type':mime[data.format]||'application/octet-stream','X-Content-Type-Options':'nosniff'}});
}catch{return fail(503);}}
