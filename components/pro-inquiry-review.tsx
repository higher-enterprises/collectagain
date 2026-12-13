'use client';
import Link from 'next/link';
import {useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import {resolveCollectorMedia,uploadCollectorMedia} from '@/lib/collector-media';
import {decisionLabels,marketTitle,type Decision,type OfferLine,type OfferTerms,type ProItem,type ProOffer} from '@/lib/pros';
import s from './pros.module.css';

export type ThreadMessage={id:string;sender_id:string;body:string;created_at:string;item_id?:string|null;attachment?:string|null};
type TradeItem={href?:string;handle:string;title:string;wanted:boolean};
const usd=(value:string|number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(Number(value));
const amountPattern='[0-9]{1,6}(\\.[0-9]{1,2})?';
function itemCash(terms:OfferTerms){
 const included=Object.values(terms.lines).filter(line=>line.decision==='offer');
 return terms.cash??(included.length&&included.every(line=>line.cash!==undefined)
   ?String(included.reduce((sum,line)=>sum+Number(line.cash),0)):undefined);
}
export function InquiryPhoto({path,alt}:{path:string;alt:string}){
 const [url,U]=useState('');
 useEffect(()=>{
   let live=true,object='';
   U('');
   void resolveCollectorMedia(path).then(value=>{
     object=value;
     if(live)U(value);
     else if(value.startsWith('blob:'))URL.revokeObjectURL(value);
   }).catch(()=>{});
   return ()=>{live=false;if(object.startsWith('blob:'))URL.revokeObjectURL(object);};
 },[path]);
 return url?<a href={url} target="_blank" rel="noreferrer" className={s.photoLink}>
   <img src={url} alt={alt} loading="lazy" className={s.itemPhoto}/>
 </a>:null;
}
function ItemReply({inquiry,item,busy,run}:{inquiry:string;item:string;busy:boolean;run:(fn:()=>Promise<void>)=>Promise<boolean>}){
 const [open,O]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();const form=e.currentTarget,data=new FormData(form);
   if(await run(async()=>{
     const file=data.get('photo');
     const photo=await uploadCollectorMedia(file instanceof File?file:null);
     const result=await getSupabase().rpc('ca_pro_item_message',{i:inquiry,item,body:data.get('body'),photo});
     if(result.error)throw result.error;
   })){form.reset();O(false);}
 }
 return <>
   <button className={s.secondary} type="button" onClick={()=>O(!open)}>{open?'Close item reply':'Message about this item'}</button>
   {open&&<form className={s.form} onSubmit={submit}>
     <label>Question or reply<textarea name="body" required maxLength={4000}/></label>
     <label>Attach photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"/></label>
     <button className={s.button} disabled={busy}>Send item message</button>
   </form>}
 </>;
}

export default function ProInquiryReview({inquiry,uid,business,status,items,offers,messages,tradeItems,busy,run}:{
 inquiry:string;uid:string;business:boolean;status:string;items:ProItem[];offers:ProOffer[];messages:ThreadMessage[];
 tradeItems:TradeItem[];busy:boolean;run:(operation:()=>Promise<void>)=>Promise<boolean>;
}){
 const [mode,M]=useState('photos'),[lines,L]=useState<Record<string,OfferLine>>({}),[trade,T]=useState<string[]>([]);
 const active=offers.find(offer=>['proposed','accepted','completed'].includes(offer.status));
 const canWrite=status!=='resolved'&&(!active||active.status==='proposed')&&(business||Boolean(active&&active.sender_id!==uid));
 const setLine=(id:string,changes:Partial<OfferLine>)=>L(prev=>{
   const line={...prev[id],...changes};
   if(!line.decision){const rest={...prev};delete rest[id];return rest;}
   if(line.decision!=='offer')delete line.cash;
   return {...prev,[id]:line};
 });
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();const form=e.currentTarget,data=new FormData(form);
   const value=(key:string)=>String(data.get(key)||'').trim()||undefined;
   const visit=value('visit');
   const terms:OfferTerms={lines,cash:value('cash'),credit:value('credit'),trade,trade_cash:value('trade_cash'),
     note:value('note'),visit_at:visit?new Date(visit).toISOString():undefined,visit_location:value('location'),
     inspection_required:data.get('inspection')==='on'};
   if(await run(async()=>{
     const r=await getSupabase().rpc('ca_pro_offer',{i:inquiry,terms});
     if(r.error)throw r.error;
   })){form.reset();L({});T([]);}
 }
 function action(id:string,actionName:string,option:string|null=null){
   void run(async()=>{
     const result=await getSupabase().rpc('ca_pro_offer_action',{o:id,action:actionName,option});
     if(result.error)throw result.error;
   });
 }
 return <>
   {!!items.length&&<section className={s.panel}>
     <div className={s.row}>
       <h2>Shared collection · {items.length} {items.length===1?'item':'items'}</h2>
       <button className={s.secondary} type="button" aria-pressed={mode==='photos'} onClick={()=>M('photos')}>Photos</button>
       <button className={s.secondary} type="button" aria-pressed={mode==='list'} onClick={()=>M('list')}>List</button>
     </div>
     <div className={mode==='photos'?s.itemGrid:s.itemList}>{items.map(item=>{
       const d=item.details;
       const itemMessages=messages.filter(m=>m.item_id===item.id);
       const details=[d.category,d.year,d.manufacturer,d.condition,d.grade&&`Grade ${d.grade}`].filter(Boolean).join(' · ');
       return <article className={s.item} id={`item-${item.id}`} key={item.id}>
         {mode==='photos'&&item.image_path&&<InquiryPhoto path={item.image_path} alt={d.name}/>}
         <h3>{d.name}</h3>
         <p className={s.muted}>{details}</p>
         <details>
           <summary>Details & item messages{itemMessages.length?` (${itemMessages.length})`:''}</summary>
           {mode==='list'&&item.image_path&&<InquiryPhoto path={item.image_path} alt={d.name}/>}
           {item.back_image_path&&<InquiryPhoto path={item.back_image_path} alt={`Back of ${d.name}`}/>}
           {d.description&&<p className={s.preserve}>{d.description}</p>}
           {Object.entries(d.attributes??{}).filter(([key,value])=>key!=='acquired_on'&&['string','number','boolean'].includes(typeof value))
             .map(([key,value])=><p key={key}><strong>{key.replaceAll('_',' ')}</strong> · {String(value)}</p>)}
           {itemMessages.map(m=><div className={s.message} key={m.id}>
             <strong>{m.sender_id===uid?'You':business?'Collector':'Business'}</strong>
             <p>{m.body}</p>{m.attachment&&<InquiryPhoto path={m.attachment} alt={`Additional photo of ${d.name}`}/>}
           </div>)}
           {status!=='resolved'&&<ItemReply inquiry={inquiry} item={item.id} busy={busy} run={run}/>}
         </details>
       </article>;
     })}</div>
   </section>}
   {canWrite&&<section className={s.panel}>
     <h2>{business?'Review collection & send a response':'Counter offer'}</h2>
     <form className={s.form} onSubmit={submit}>
       {!!items.length&&<div className={s.offerLines}>{items.map(item=><div className={s.item} key={item.id}>
         <label>{item.details.name}
           <select value={lines[item.id]?.decision??''} onChange={e=>setLine(item.id,{decision:(e.target.value||undefined) as Decision|undefined})}>
             <option value="">No decision</option>
             {Object.entries(decisionLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
           </select>
         </label>
         {lines[item.id]?.decision&&<>
           {lines[item.id].decision==='offer'&&<label>Item cash offer in USD<input inputMode="decimal" pattern={amountPattern}
             value={lines[item.id]?.cash??''} onChange={e=>setLine(item.id,{cash:e.target.value||undefined})}/></label>}
           <label>Item note<input maxLength={500} value={lines[item.id]?.note??''} onChange={e=>setLine(item.id,{note:e.target.value})}/></label>
         </>}
       </div>)}</div>}
       <label>Cash total in USD<input name="cash" inputMode="decimal" pattern={amountPattern}/></label>
       <label>Store credit total in USD<input name="credit" inputMode="decimal" pattern={amountPattern}/></label>
       {!!tradeItems.length&&<fieldset><legend>Marketplace items offered in trade</legend>
         <div className={s.picker}>{tradeItems.map(item=><label key={item.handle}>
           <input type="checkbox" checked={trade.includes(item.handle)} onChange={e=>T(e.target.checked?[...trade,item.handle]:trade.filter(h=>h!==item.handle))}/>
           {item.title}{item.wanted&&' · Public want-list match'}
         </label>)}</div>
         {!!trade.length&&<label>Cash included with these trade items in USD<input name="trade_cash" inputMode="decimal" pattern={amountPattern}/></label>}
       </fieldset>}
       <fieldset className={s.form}><legend>Inspection or visit</legend>
         <label><span><input name="inspection" type="checkbox"/> Terms depend on in-person inspection</span></label>
         <label>Propose a visit in your local time<input name="visit" type="datetime-local"/></label>
         <label>Visit location<input name="location" maxLength={250}/></label>
       </fieldset>
       <label>Message or offer terms<textarea name="note" maxLength={2000}/></label>
       <button className={s.button} disabled={busy}>{business?'Send consolidated response':'Send counter'}</button>
     </form>
   </section>}
   {!!offers.length&&<section className={s.panel}>
     <h2>Offers & collection reviews</h2>
     <div className={s.stack}>{offers.map(offer=>{
       const terms=offer.terms, cash=itemCash(terms);
       const canRespond=offer.status==='proposed'&&offer.sender_id!==uid&&status!=='resolved';
       return <article key={offer.id} className={s.review}>
         <h3>{offer.sender_id===uid?'Your response':business?'Collector response':'Business response'}</h3>
         <p className={s.muted}>{offer.status==='superseded'&&!cash&&!terms.credit&&!terms.trade.length?'Collection review':offer.status}
           {offer.chosen&&` · ${offer.chosen}`} · {new Date(offer.created_at).toLocaleString()}</p>
         {!!Object.keys(terms.lines).length&&<ul className={s.offerLines}>
           {Object.entries(terms.lines).map(([id,line])=><li key={id}>
             <a href={`#item-${id}`}><strong>{items.find(item=>item.id===id)?.details.name??'Collection item'}</strong></a>
             {' · '}{decisionLabels[line.decision]}{line.cash&&` · ${usd(line.cash)}`}{line.note&&` · ${line.note}`}
           </li>)}
         </ul>}
         {cash!==undefined&&<p><strong>{usd(cash)} cash</strong></p>}
         {terms.credit!==undefined&&<p><strong>{usd(terms.credit)} store credit</strong></p>}
         {!!terms.trade.length&&<div className={s.actions}>
           {terms.trade.map(handle=><Link href={tradeItems.find(x=>x.handle===handle)?.href??`/marketplace/${handle}`} key={handle}>{tradeItems.find(x=>x.handle===handle)?.title??marketTitle(handle)}</Link>)}
           {terms.trade_cash&&<strong>+ {usd(terms.trade_cash)} cash</strong>}
         </div>}
         {terms.inspection_required&&<p>Subject to in-person inspection.</p>}
         {terms.visit_at&&<p>Proposed visit · <time dateTime={terms.visit_at}>{new Date(terms.visit_at).toLocaleString()}</time>
           {terms.visit_location&&` · ${terms.visit_location}`}</p>}
         {terms.note&&<p className={s.preserve}>{terms.note}</p>}
         {canRespond&&<div className={s.actions}>
           {cash!==undefined&&<button className={s.button} disabled={busy} onClick={()=>action(offer.id,'accepted','cash')}>Accept cash</button>}
           {terms.credit!==undefined&&<button className={s.button} disabled={busy} onClick={()=>action(offer.id,'accepted','credit')}>Accept credit</button>}
           {!!terms.trade.length&&<button className={s.button} disabled={busy} onClick={()=>action(offer.id,'accepted','trade')}>Accept trade</button>}
           <button className={s.secondary} disabled={busy} onClick={()=>action(offer.id,'declined')}>Decline offer</button>
         </div>}
         {offer.status==='accepted'&&business&&<button className={s.button} disabled={busy} onClick={()=>action(offer.id,'completed')}>Mark exchange complete</button>}
       </article>;
     })}</div>
   </section>}
 </>;
}
