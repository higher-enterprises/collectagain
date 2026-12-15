"use client";
import {useEffect,useState} from 'react';
import Link from 'next/link';
export default function BetaMemberSheet({title,path}:{title:string;path:string}){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{setVisible(false);const timer=window.setTimeout(()=>setVisible(true),1500);return()=>window.clearTimeout(timer)},[path]);
 if(!visible)return null;
 return <section className="ca-member-sheet ca-beta-sheet" aria-labelledby="ca-member-title">
 <h2 id="ca-member-title">{title} is a members-only feature.</h2>
 <p>This Collect Again feature is currently in beta testing, and access is by invitation only. If you are interested in helping to shape our community, apply to become a beta tester below and we will be in touch.</p>
 <Link className="primary" href="/beta">Apply Now</Link>
 </section>;
}
