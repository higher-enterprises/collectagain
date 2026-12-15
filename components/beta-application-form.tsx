"use client";
import {useState} from 'react';
import Link from 'next/link';
import {getSupabase} from '@/lib/supabase';
export default function BetaApplicationForm({modal=false}:{modal?:boolean}){
 const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 return <div className="auth-form"><div className="eyebrow">COLLECT AGAIN</div><h2>{done?'Application received.':'Apply for beta access.'}</h2>{done?<p>Thank you for your interest. We will be in touch after reviewing your application.</p>:<><p>Tell us a little about yourself. Beta access is by invitation only.</p><form onSubmit={async e=>{e.preventDefault();if(busy)return;const f=new FormData(e.currentTarget);setBusy(true);setError('');try{const {error}=await getSupabase().rpc('ca_apply_beta',{p_application:Object.fromEntries(f.entries())});if(error)throw error;setDone(true)}catch{setError('Unable to submit right now. Please try again.')}finally{setBusy(false)}}}>
 {['First name','Last name','Email','City','State / region','ZIP / postal code','Country'].map((label,i)=><label key={label}>{label}<input name={['first_name','last_name','email','city','region','postal_code','country'][i]} type={i===2?'email':'text'} required maxLength={i===2?254:100}/></label>)}
 <label>User type<select name="user_type" required defaultValue=""><option value="" disabled>Select one</option>{['Collector','Dealer','Shop owner','Professional','Enthusiast','Other'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Collecting interests<input name="interests" required maxLength={500} placeholder="Sports cards, comics, coins, etc."/></label>
 <label>Collecting experience<select name="experience" required><option>Just starting</option><option>1–5 years</option><option>6–10 years</option><option>Over 10 years</option></select></label>
 <label>Beta interests<select name="features" required><option>Community and Tradespace</option><option>Community</option><option>Tradespace</option></select></label>
 <label>What would you like to accomplish?<textarea name="notes" maxLength={2000} rows={4}/></label>
 <p>By applying, you agree that we may contact you about your beta application.</p>{error&&<p role="alert">{error}</p>}<button className="auth-primary" disabled={busy}>{busy?'Submitting…':'Submit application'}</button></form></>}{!modal&&<Link className="auth-secondary" href="/">Back to Discover</Link>}</div>;
}
