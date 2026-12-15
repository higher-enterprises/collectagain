"use client";
import {useEffect,useState,useRef} from 'react';
import BetaApplicationForm from './beta-application-form';
export default function BetaMemberSheet({title,path}:{title:string;path:string}){
 const [visible,setVisible]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{dialog.current?.close();setVisible(false);const timer=window.setTimeout(()=>setVisible(true),1500);return()=>window.clearTimeout(timer)},[path]);
 if(!visible)return null;
 return <><section className="ca-member-sheet ca-beta-sheet" aria-labelledby="ca-member-title">
 <h2 id="ca-member-title">{title} is a members-only feature.</h2>
 <p>This Collect Again feature is currently in beta testing, and access is by invitation only. If you are interested in helping to shape our community, apply to become a beta tester below and we will be in touch.</p>
 <button type="button" className="primary" onClick={()=>dialog.current?.showModal()}>Apply Now</button>
 </section><dialog ref={dialog} className="ca-beta-dialog" aria-label="Apply for beta access"><button type="button" className="ca-beta-close" aria-label="Close application" onClick={()=>dialog.current?.close()}>×</button><BetaApplicationForm modal/></dialog></>;
}
