import {createClient} from '@supabase/supabase-js';
import {StreamChat} from 'stream-chat';
import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function readCollectorName(message: object): string | undefined {
 if ("collector_name" in message && typeof message.collector_name === "string") return message.collector_name;
 if ("custom" in message && message.custom && typeof message.custom === "object" && "collector_name" in message.custom && typeof message.custom.collector_name === "string") return message.custom.collector_name;
 return undefined;
}
export async function POST(req:Request){
 try{
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:'Sign in first.'},401);
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:{user}}=await db.auth.getUser(token);if(!user)return reply({error:'Session expired.'},401);
 const b=await req.json();if(typeof b.club!=='string'||!uuid.test(b.club)||!['read','send'].includes(b.action))return reply({error:'Invalid request.'},400);
 const allowed=async()=>{const r=await db.from('collector_club_members').select('status').eq('club_id',b.club).eq('user_id',user.id).eq('status','active').maybeSingle();return !r.error&&!!r.data;};
 if(!await allowed())return reply({error:'Active membership required.'},403);
 const key=process.env.NEXT_PUBLIC_STREAM_API_KEY,secret=process.env.STREAM_API_SECRET;if(!key||!secret)return reply({error:'Chat unavailable.'},503);
 const chat=StreamChat.getInstance(key,secret);
 // Dedicated server-only identity, never issue a client token for it.
 const bot='collectagain-club-service';
 await chat.upsertUser({id:bot,name:'Collect Again Clubs'});
 const channel=chat.channel('messaging',`ca-club-${b.club}`,{created_by_id:bot,members:[bot]});
 await channel.create();
 if(!await allowed())return reply({error:'Membership revoked.'},403);
 if(b.action==='send'){
 const body=typeof b.text==='string'?b.text.trim():'';if(!body||body.length>2000)return reply({error:'Enter 1–2000 characters.'},400);
 const p=await db.from('profiles').select('username').eq('id',user.id).single();if(p.error)return reply({error:'Profile unavailable.'},403);
 if(!await allowed())return reply({error:'Membership revoked.'},403);
 const message = {text:body,user_id:bot,collector_id:user.id,collector_name:p.data.username};
 await channel.sendMessage(message);
 }
 const state=await channel.query({watch:false,state:true,presence:false,messages:{limit:50}});
 if(!await allowed())return reply({error:'Membership revoked.'},403);
 return reply({messages:state.messages.map(m=>({id:m.id,text:m.text,created_at:m.created_at,custom:{collector_name:readCollectorName(m)}}))});
 }catch(e){console.error('Club chat failed',e instanceof Error?e.name:'unknown');return reply({error:'Club chat unavailable.'},502);}
}
