'use client';
import {useEffect,useState} from 'react';
import {getSupabase} from '@/lib/supabase';
import styles from './my-businesses.module.css';
import CommerceProductManager from './commerce-product-manager';
type Result={state?:string;error?:string;seller?:{name:string;status:string};inventory?:{products:{id:string;title:string;status:string}[];count:number}};
export default function ProMercurSettings({listingId}:{listingId:string}){
 const [result,setResult]=useState<Result>({});const [busy,setBusy]=useState(false);
 async function request(method:string){setBusy(true);try{const {data}=await getSupabase().auth.getSession();const token=data.session?.access_token;if(!token)throw new Error('Sign in required');const r=await fetch(`/api/mercur/business?listingId=${encodeURIComponent(listingId)}`,{method,headers:{Authorization:`Bearer ${token}`},cache:'no-store'});setResult(await r.json());}catch{setResult({error:'Unable to load marketplace connection.'});}finally{setBusy(false);}}
 useEffect(()=>{void request('GET');},[listingId]);
 if(result.state==='connected')return <CommerceProductManager key={listingId} listingId={listingId}/>;
 return <section className={styles.card}><h3>Marketplace</h3>{result.error&&<p role="alert">{result.error}</p>}{result.state&&<p>Status: {result.seller?.status??result.state}</p>}{result.seller&&<p>{result.seller.name}</p>}{result.state==='not_connected'&&<button className={styles.primary} disabled={busy} onClick={()=>{if(window.confirm('Activate marketplace selling for this business?'))void request('POST');}}>Activate marketplace</button>}<button className={styles.secondary} disabled={busy} onClick={()=>void request('GET')}>Refresh</button>{result.inventory&&<><h4>Products ({result.inventory.count})</h4><ul className={styles.rows}>{result.inventory.products.map(p=><li key={p.id}>{p.title} · {p.status}</li>)}</ul></>}</section>;
}
