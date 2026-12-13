'use client';
import {useEffect,useState} from 'react';
import {getSupabase} from '@/lib/supabase';
import styles from './collector-profile.module.css';
type Want={id:string;name:string;is_public:boolean;items:{id:string;name:string;method:string;quantity:number}[]};
export default function PublicWantList({owner}:{owner:string}){
 const [lists,setLists]=useState<Want[]>([]),[ready,setReady]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;setReady(false);setLists([]);setError('');void (async()=>{try{const r=await getSupabase().rpc('ca_wants',{p_owner:owner});if(r.error)throw r.error;if(live)setLists((r.data??[]).filter((w:Want)=>w.is_public));}catch{if(live)setError('Unable to load want list.');}finally{if(live)setReady(true);}})();return()=>{live=false;};},[owner]);
 const rows=lists.flatMap(w=>w.items.map(i=>({...i,list:w.name,key:`${w.id}:${i.id}`})));
 return <div>{error?<p role="alert">{error}</p>:ready&&!rows.length?<p>No public wants yet.</p>:rows.map(i=><div className={styles.panel} key={i.key}><strong>{i.name}</strong><p>{i.list} · {i.method==='either'?'Purchase or trade':i.method==='purchase'?'Purchase':'Trade'} · Qty {i.quantity}</p></div>)}</div>;
}
