'use client';
import {useState} from 'react';
import Link from 'next/link';
import {getSupabase} from '@/lib/supabase';
export default function Waitlist(){
 const [email,setEmail]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 return <div className="auth-form"><div className="eyebrow">COLLECT AGAIN</div><h2>{done?"You're on the list.":'Join the waiting list.'}</h2>{done?<p>Thank you for your interest. We'll be in touch when Collect Again opens.</p>:<><p>Be among the first to discover, collect and connect when we launch.</p><form onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);setError('');try{const {error}=await getSupabase().rpc('ca_join_waitlist',{p_email:email.trim().toLowerCase()});if(error)throw error;setDone(true);}catch{setError('Unable to join right now. Please try again.');}finally{setBusy(false);}}}><label>Email address<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><p>By joining, you agree to receive Collect Again launch updates by email.</p>{error&&<p role="alert" className="auth-message">{error}</p>}<button className="auth-primary" disabled={busy}>{busy?'Please wait…':'Join the waiting list'}</button></form></>}<Link className="auth-secondary" href="/login">Back to sign in</Link></div>;
}
