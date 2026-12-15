"use client";
import {useEffect,useState} from 'react';
import Link from 'next/link';
export default function BetaMemberSheet({title,path}:{title:string;path:string}){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{setVisible(false);const timer=window.setTimeout(()=>setVisible(true),1500);return()=>window.clearTimeout(timer)},[path]);
 if(!visible)return null;
 return <section className="ca-member-sheet ca-beta-sheet" aria-labelledby="ca-member-title">
 <h2 id="ca-member-title">{title} is a members-only feature.</h2>
 <p>We are currently beta testing, and access is by invitation only.</p>
 <p>Interested in helping shape Collect Again? Apply to become a beta tester and we will be in touch.</p>
 <Link className="primary" href="/beta">Apply for Beta Access</Link>
 <Link href={'/login?next='+encodeURIComponent(path)}>Already invited? Sign in</Link>
 <Link href="/">Continue exploring</Link>
 </section>;
}
