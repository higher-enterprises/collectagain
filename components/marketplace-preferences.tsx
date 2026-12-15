'use client';
import { useEffect,useState } from 'react';
import { getSupabase } from '@/lib/supabase';
export default function MarketplacePreferences() {
    const [enabled,setEnabled]=useState(false),[ready,setReady]=useState(false),[message,setMessage]=useState('');
    useEffect(()=>{void (async()=>{try{const db=getSupabase();const {data:{user}}=await db.auth.getUser();if(!user)return;const {data,error}=await db.from('ca_marketplace_preferences').select('recommendations').eq('user_id',user.id).maybeSingle();if(error)throw error;setEnabled(data?.recommendations??false);setReady(true);}catch{setMessage('Preferences unavailable.');}})();},[]);
    async function save(value:boolean){setReady(false);try{const db=getSupabase();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error();const {error}=await db.from('ca_marketplace_preferences').upsert({user_id:user.id,recommendations:value});if(error)throw error;setEnabled(value);setMessage('Preference saved.');}catch{setMessage('Unable to save preference.');}finally{setReady(true);}}
    return <section className="account-card"><h2>Marketplace preferences</h2><label><input type="checkbox" checked={enabled} disabled={!ready} onChange={e=>void save(e.target.checked)}/> Show personalized recommendations</label><p role="status">{message}</p></section>;
}
