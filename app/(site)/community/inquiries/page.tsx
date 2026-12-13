'use client';

import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import {inquiryLabels,marketTitle,type Intent,type ProItem,type ProOffer} from '@/lib/pros';
import ProInquiryReview,{InquiryPhoto,type ThreadMessage} from '@/components/pro-inquiry-review';
import type {ProProduct} from '@/lib/shopify/pro-items';
import s from '@/components/pros.module.css';

type ExchangeSnapshot={title:string;details:string;quantity:number};
type Thread={
 id:string;customer_id:string;listing_id:string|null;product_handle:string|null;created_at:string;status:string;intent?:Intent;
 pro_exchange_context?:{want?:ExchangeSnapshot;mat?:ExchangeSnapshot};
 directory_listings?:{name:string;slug:string;marketplace_handles?:string[]}|null;
};
type Detail={messages:ThreadMessage[];items:ProItem[];offers:ProOffer[]};
const empty:Detail={messages:[],items:[],offers:[]};
const comparable=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]/g,'');
function title(t:Thread){return t.directory_listings?.name ?? (t.product_handle?marketTitle(t.product_handle):'Business inquiry');}

export default function Page(){
 const [threads,T]=useState<Thread[]>([]),[selected,S]=useState(''),[detail,D]=useState<Detail>(empty);
 const [uid,U]=useState(''),[error,E]=useState(''),[busy,B]=useState(false),[ready,R]=useState(false);
 const [wants,W]=useState<Set<string>>(new Set());
 const [products,J]=useState<{slug:string;items:ProProduct[]}|null>(null);
 const db=getSupabase();
 const loadThreads=useCallback(async(viewer:string)=>{
   const target=new URLSearchParams(window.location.search).get('thread');
   const list=db.from('commercial_inquiries').select('*,directory_listings(name,slug,marketplace_handles)')
     .order('created_at',{ascending:false}).limit(200);
   const link=target&&/^[0-9a-f-]{36}$/i.test(target)
     ?db.from('commercial_inquiries').select('*,directory_listings(name,slug,marketplace_handles)').eq('id',target).maybeSingle()
     :Promise.resolve({data:null,error:null});
   const [result,deepLink]=await Promise.all([list,link]);
   if(result.error)throw result.error;
   const rows:Thread[]=result.data??[];
   if(deepLink.data&&!rows.some(t=>t.id===deepLink.data.id))rows.unshift(deepLink.data as Thread);
   T(rows);U(viewer);
   S(existing=>rows.some(t=>t.id===existing)?existing:rows.find(t=>t.id===target)?.id??rows[0]?.id??'');
   R(true);
 },[db]);
 useEffect(()=>{
   let live=true;
   void db.auth.getUser().then(async({data:{user}})=>{
     if(!live)return;
     if(!user){R(true);return;}
     try{await loadThreads(user.id);}catch(e){if(live){E((e as Error).message);R(true);}}
   });
   return ()=>{live=false;};
 },[db,loadThreads]);
 const loadDetail=useCallback(async(id:string)=>{
   const [messages,items,offers]=await Promise.all([
     db.from('commercial_messages').select('*').eq('inquiry_id',id).order('created_at',{ascending:false}).order('id').limit(250),
     db.from('pro_inquiry_items').select('id,image_path,back_image_path,details').eq('inquiry_id',id).order('id'),
     db.from('pro_offers').select('*').eq('inquiry_id',id).order('created_at',{ascending:false}),
   ]);
   const problem=messages.error??items.error??offers.error;
   if(problem)throw problem;
   return {messages:(messages.data??[]).reverse(),items:items.data??[],offers:offers.data??[]};
 },[db]);

 const thread=threads.find(t=>t.id===selected);
 const customer=thread?.customer_id;
 const business=Boolean(customer&&customer!==uid);
 useEffect(()=>{
   let live=true;
   if(!selected)return;
   const refresh=()=>void loadDetail(selected).then(data=>{if(live)D(data);})
     .catch(e=>{if(live)E(e.message);});
   refresh();
   const timer=window.setInterval(()=>{refresh();if(uid)void loadThreads(uid).catch(()=>{});},12000);
   return ()=>{live=false;window.clearInterval(timer);};
 },[selected,loadDetail,loadThreads,uid]);
 useEffect(()=>{
   let live=true;
   W(new Set());
   if(business&&customer){
     void db.rpc('ca_wants',{p_owner:customer}).then(r=>{
       if(live&&!r.error)W(new Set((r.data as {is_public:boolean;items:{name:string}[]}[]??[])
         .filter(list=>list.is_public).flatMap(list=>list.items.map(item=>comparable(item.name)))));
     });
   }
   return ()=>{live=false;};
 },[db,business,customer]);
 const listingSlug=thread?.directory_listings?.slug;
 const hasTradeItems=Boolean(thread?.directory_listings?.marketplace_handles?.length);
 useEffect(()=>{
   if(!listingSlug||!hasTradeItems)return;
   const abort=new AbortController();
   void fetch(`/api/pro-marketplace?slug=${encodeURIComponent(listingSlug)}`,{signal:abort.signal})
     .then(async response=>response.ok?response.json():null)
     .then(result=>{if(result&&!abort.signal.aborted)J({slug:listingSlug,items:result.products});}).catch(()=>{});
   return ()=>abort.abort();
 },[listingSlug,hasTradeItems]);
 async function run(operation:()=>Promise<void>){
   if(!selected||busy)return false;
   B(true);E('');
   try{await operation();D(await loadDetail(selected));await loadThreads(uid);return true;}
   catch(e){E((e as Error).message);return false;}finally{B(false);}
 }
 async function reply(e:FormEvent<HTMLFormElement>){
   e.preventDefault();
   const form=e.currentTarget,body=String(new FormData(form).get('body')??'').trim();
   if(!body)return;
   if(await run(async()=>{
     const r=await db.rpc('ca_inquiry_send',{i:selected,b:body});
     if(r.error)throw r.error;
   }))form.reset();
 }
 const availableProducts=products&&products.slug===listingSlug?products.items:[];
 const tradeItems=availableProducts.filter(product=>product.availableForSale).map(product=>({
   href:product.href,handle:product.handle,title:product.title,wanted:wants.has(comparable(product.title)),
 })).sort((a,b)=>Number(b.wanted)-Number(a.wanted));
 return <main className={s.page}>
   <h1>Business inquiries</h1>
   {error&&<p role="alert" className={s.error}>{error}</p>}
   {!ready&&<p>Loading inquiries…</p>}
   {ready&&!threads.length&&<p>{uid?'No inquiries yet.':'Sign in to view inquiries.'}</p>}
   {!!threads.length&&<div className={s.inbox}>
     <nav className={s.panel} aria-label="Inquiries">
       {threads.map(t=><button key={t.id} className={s.thread} type="button" disabled={busy} aria-pressed={selected===t.id}
         onClick={()=>{if(selected!==t.id){D(empty);S(t.id);E('');}}}>
         {title(t)}<br/><small>{t.customer_id===uid?'Sent':'Received'} · {inquiryLabels[t.intent??'general']}</small>
       </button>)}
     </nav>
     {thread&&<div key={selected} className={s.stack}>
       <section className={s.panel}>
         <h2>{title(thread)}</h2>
         <p>{inquiryLabels[thread.intent??'general']} · {thread.status}</p>
         {([[thread.pro_exchange_context?.want,'Want List'],[thread.pro_exchange_context?.mat,'Requested Trademat item']] as const).map(([entry,label])=>entry&&
           <article className={s.review} key={label}>
             <h3>{label}</h3><p>{entry.title} · Quantity {entry.quantity}</p>
             {entry.details&&<p className={s.preserve}>{entry.details}</p>}
           </article>)}
       </section>
       {thread.listing_id&&<ProInquiryReview key={selected} inquiry={selected} uid={uid} business={business} status={thread.status}
         items={detail.items} offers={detail.offers} messages={detail.messages} tradeItems={tradeItems} busy={busy} run={run}/>}
       <section className={s.panel}>
         <h2>Conversation</h2>
         <div className={s.stack}>{detail.messages.filter(m=>!m.item_id).map(m=><article key={m.id} className={s.message}>
           <strong>{m.sender_id===uid?'You':business?'Collector':'Business'}</strong>
           <small className={s.muted}> · {new Date(m.created_at).toLocaleString()}</small>
           <p>{m.body}</p>
           {m.attachment&&<InquiryPhoto path={m.attachment} alt="Inquiry photo"/>}
         </article>)}</div>
         <form className={s.form} onSubmit={reply}>
           <label>Reply<textarea name="body" required maxLength={4000}/></label>
           <button className={s.button} disabled={busy}>Send reply</button>
         </form>
       </section>
     </div>}
   </div>}
 </main>;
}
