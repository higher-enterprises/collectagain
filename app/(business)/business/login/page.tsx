'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import ProOnboardingAuth from '@/components/pro-onboarding-auth';
import './business.css';
const owners=['sports-cards','records','comics','antiques','coins','toys','auctions','online-seller'];
function Continue(){const router=useRouter();useEffect(()=>{router.replace('/pros/my-businesses')},[router]);return <p>Opening Business Center…</p>}
export default function Page(){const [signIn,setSignIn]=useState(false);const [owner,setOwner]=useState<string|null>(null);useEffect(()=>{setOwner(owners[Math.floor(Math.random()*owners.length)]);},[]);return <main className="bc-entry"><section className="bc-login"><div className="bc-brand"><Link className="logo" href="/pros" aria-label="Collect Again">collect<br/>again<span>.</span></Link><p>BUSINESS CENTER</p></div><div className="bc-actions"><h2>Grow your business.</h2><p>Claim your existing listing or create a free business profile.</p><Link href="/business/verify" className="bc-primary bc-button">Claim or list →</Link><p className="bc-account-label">Already have an account?</p><button className="bc-secondary bc-button" type="button" aria-expanded={signIn} onClick={()=>setSignIn(v=>!v)}>Sign in</button>{signIn&&<ProOnboardingAuth returnPath="/business/verify"><Continue/></ProOnboardingAuth>}<Link href="/forgot-password">Forgot password?</Link><Link className="bc-collector" href="https://www.collectagain.com/login">Collector sign in →</Link></div></section><section className="bc-art">{owner&&<img className="bc-owner" src={'/images/auth/business/owners/'+owner+'.webp'} alt=""/>}<h1>Your business.<br/>A world of collectors.</h1></section></main>}
