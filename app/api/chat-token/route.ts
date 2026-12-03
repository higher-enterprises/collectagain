import {createClient} from '@supabase/supabase-js';
import {StreamChat} from 'stream-chat';
import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 try{
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:'Sign in first.'},401);
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:{user}}=await db.auth.getUser(token);if(!user)return reply({error:'Session expired.'},401);
 const {data:p,error}=await db.from('profiles').select('id,username,first_name,last_name,onboarded').eq('id',user.id).single();
 if(error||!p?.onboarded)return reply({error:'Complete your collector profile first.'},403);
 const key=process.env.NEXT_PUBLIC_STREAM_API_KEY,secret=process.env.STREAM_API_SECRET;
 if(!key||!secret)return reply({error:'Stream is not configured.'},503);
 const chat=StreamChat.getInstance(key,secret);
 const identity={id:user.id,name:`${p.first_name||''} ${p.last_name||''}`.trim()||p.username};
 const b=await req.json();
 if(b.target){
 if(typeof b.target!=='string'||b.target===user.id)return reply({error:'Invalid recipient.'},400);
 const {data:t}=await db.from('profiles').select('id,username,first_name,last_name,onboarded').eq('id',b.target).eq('onboarded',true).maybeSingle();
 if(!t)return reply({error:'Collector unavailable.'},404);
 await chat.upsertUsers([identity,{id:t.id,name:`${t.first_name||''} ${t.last_name||''}`.trim()||t.username}]);
 const channel=chat.channel('messaging',{members:[user.id,t.id],created_by_id:user.id});
 await channel.create();return reply({cid:channel.cid});
 }
 await chat.upsertUser(identity);
 return reply({key,user:identity,token:chat.createToken(user.id,Math.floor(Date.now()/1000)+3600)});
 }catch(e){console.error('Chat setup failed',e instanceof Error?e.name:'unknown');return reply({error:'Unable to connect to messaging. Check Stream Chat configuration.'},502);}
}
