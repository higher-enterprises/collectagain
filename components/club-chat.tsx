'use client';
import {useEffect,useState,useCallback} from 'react';
import {getSupabase} from '@/lib/supabase';
type Message={id:string;text:string;created_at:string;custom?:{collector_name?:string}};
export function ClubChat({club}:{club:string}){
 const [messages,setMessages]=useState<Message[]>([]),[body,setBody]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const request=useCallback(async(action:string,text?:string)=>{const {data:{session}}=await getSupabase().auth.getSession();const r=await fetch('/api/club-chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session?.access_token||''}`},body:JSON.stringify({club,action,text})});const data=await r.json();if(!r.ok)throw Error(data.error);return data.messages as Message[];},[club]);
 useEffect(()=>{let live=true;let running=false;const load=async()=>{if(running)return;running=true;try{const m=await request('read');if(live){setMessages(m);setError('');}}catch(e){if(live){setMessages([]);setError(e instanceof Error?e.message:'Chat unavailable');}}finally{running=false;}};void load();const timer=setInterval(load,5000);return()=>{live=false;clearInterval(timer);};},[request]);
 return <section><h3>Club conversation</h3>{error&&<p role="alert">{error}</p>}<div aria-live="polite" style={{maxHeight:320,overflowY:'auto'}}>{messages.map(m=><p key={m.id}><strong>{m.custom?.collector_name||'Collector'}</strong> {m.text}</p>)}</div><form onSubmit={async e=>{e.preventDefault();setBusy(true);try{setMessages(await request('send',body));setBody('');setError('');}catch(e){setError(e instanceof Error?e.message:'Send failed');}finally{setBusy(false);}}}><textarea value={body} maxLength={2000} onChange={e=>setBody(e.target.value)} placeholder="Message club members"/><button disabled={busy||!body.trim()}>Send</button></form></section>;
}
