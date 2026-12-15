"use client";
import {useState} from 'react';
import {categories} from '@/lib/catalog';
import Link from 'next/link';
import {getSupabase} from '@/lib/supabase';
export default function BetaApplicationForm({modal=false}:{modal?:boolean}){
 const [interests,setInterests]=useState<string[]>([]);
 const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 return <div className="auth-form"><div className="eyebrow">COLLECT AGAIN</div><h2>{done?'Application received.':'Apply for beta access.'}</h2>{done?<p>Thank you for your interest. We will be in touch after reviewing your application.</p>:<><p>Tell us a little about yourself. Beta access is by invitation only.</p><form className="ca-beta-form" onSubmit={async e=>{e.preventDefault();if(busy)return;if(!interests.length){setError('Select at least one collecting interest.');return;}const f=new FormData(e.currentTarget);setBusy(true);setError('');try{const {error}=await getSupabase().rpc('ca_apply_beta',{p_application:{...Object.fromEntries(f.entries()),interests:interests.join(', ')}});if(error)throw error;setDone(true)}catch{setError('Unable to submit right now. Please try again.')}finally{setBusy(false)}}}>
 {['First name','Last name','Email','City','State / region','ZIP / postal code'].map((label,i)=><label key={label}>{label}<input name={['first_name','last_name','email','city','region','postal_code'][i]} type={i===2?'email':'text'} required maxLength={i===2?254:100}/></label>)}
 <div className="ca-beta-interests"><span>Collecting interests</span><details><summary>{interests.length?`${interests.length} selected`:'Select categories'}</summary><div className="ca-beta-options">{categories.map(category=><label key={category}><input type="checkbox" checked={interests.includes(category)} onChange={e=>setInterests(old=>e.target.checked?[...old,category]:old.filter(x=>x!==category))}/>{category}</label>)}</div></details></div>
 <label>Collecting experience<select name="experience" required><option>Just starting</option><option>1–5 years</option><option>6–10 years</option><option>Over 10 years</option></select></label>
 <label>What would you like to accomplish?<textarea name="notes" maxLength={2000} rows={4}/></label>
 <p>By applying, you agree that we may contact you about your beta application.</p>{error&&<p role="alert">{error}</p>}<div className="ca-beta-submit"><button type="submit" className="auth-primary" disabled={busy}>{busy?'Submitting…':'Submit application'}</button></div></form></>}{!modal&&<Link className="auth-secondary" href="/eras">Back to Discover</Link>}</div>;
}
