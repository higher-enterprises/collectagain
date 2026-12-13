'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import {getSupabase} from '@/lib/supabase';
import type {FormEvent} from 'react';
import './business.css';
const owners=['sports-cards','records','comics','antiques','coins','toys','auctions','online-seller'];
function BusinessSignIn(){
 const router=useRouter();
 const [email,setEmail]=useState(''), [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false), [message,setMessage]=useState('');
 async function signIn(e:FormEvent<HTMLFormElement>){
  e.preventDefault(); if(busy)return; setBusy(true);setMessage('');
  try {
   const {error}=await getSupabase().auth.signInWithPassword({email:email.trim(),password});
   if(error)throw error;
   router.replace('/pros/my-businesses');
  } catch(e){setMessage(e instanceof Error?e.message:'Unable to sign in. Please try again.');}
  finally{setBusy(false);}
 }
 return <form className="bc-signin-form" onSubmit={signIn}>
  <label>Email address<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
  <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
  {message&&<p role="alert" className="bc-signin-error">{message}</p>}
  <button type="submit" className="bc-button bc-primary" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
 </form>;
}
export default function Page(){const [owner,setOwner]=useState<string|null>(null);useEffect(()=>{setOwner(owners[Math.floor(Math.random()*owners.length)]);},[]);return <main className="bc-entry"><section className="bc-login"><div className="bc-brand"><Link className="logo" href="/pros" aria-label="Collect Again">collect<br/>again<span>.</span></Link><p>BUSINESS CENTER</p></div><div className="bc-actions"><h2>Grow your business.</h2><p>Claim your existing listing or create a free business profile.</p><Link href="/business/verify" className="bc-primary bc-button">Claim or list →</Link><p className="bc-account-label">Already have an account?</p><BusinessSignIn/><Link href="/forgot-password">Forgot password?</Link><Link className="bc-collector" href="https://www.collectagain.com/login">Collector sign in →</Link></div></section><section className="bc-art">{owner&&<img className="bc-owner" src={'/images/auth/business/owners/'+owner+'.webp'} alt=""/>}<h1>Your business.<br/>A world of collectors.</h1></section></main>}
