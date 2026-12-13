'use client';

import {useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import {categories} from '@/lib/auctions/categories';
import {exchangeIntent,type ExchangeEntry,type ProEbaySettings} from '@/lib/pro-commerce';
import s from './my-businesses.module.css';

export default function ProCommerceSettings({listingId,area}:{listingId:string;area:'auctions'|'trade'}){
 const db=getSupabase();
 const [ebay,setEbay]=useState<ProEbaySettings|null>(null);
 const [entries,setEntries]=useState<ExchangeEntry[]>([]);
 const [editing,setEditing]=useState<ExchangeEntry|null>(null);
 const [loading,setLoading]=useState(true);
 const [failed,setFailed]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [catalogQuery,setCatalogQuery]=useState('');
 const [catalogMatches,setCatalogMatches]=useState<{id:string;name:string;item_number:string|null;edition:string|null}[]>([]);
 const [catalogId,setCatalogId]=useState('');
 async function findCatalog(){
   const {data,error}=await db.rpc('ca_collectible_catalog',{
     p_query:catalogQuery.trim(),p_decade:null,p_brand:null,p_manufacturer:null,p_offset:0,
   });
   setCatalogMatches(data??[]);
   setMessage(error?'Could not search the catalog.':data?.length?'':'No catalog items match.');
 }

 useEffect(()=>{
   let active=true;
   async function load(){
     const result=area==='auctions'
       ?await db.from('pro_ebay_settings').select('seller_username,category_id,store_url').eq('listing_id',listingId).maybeSingle()
       :await db.from('pro_exchange_entries').select('*').eq('listing_id',listingId).order('created_at',{ascending:false});
     if(!active)return;
     if(result.error){setFailed(true);setMessage('Could not load settings. Check that migration 038 has been applied.');}
     else if(area==='auctions')setEbay(result.data as ProEbaySettings|null);
     else setEntries(result.data as ExchangeEntry[]);
     setLoading(false);
   }
   void load();
   return()=>{active=false;};
 },[db,listingId,area]);

 async function save(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const form=event.currentTarget, data=new FormData(form);
   const text=(key:string)=>String(data.get(key)??'').trim();
   setBusy(true);
   setMessage('');
   try{
     if(area==='auctions'){
       const settings={seller_username:text('seller').toLowerCase()||null,category_id:text('category'),store_url:text('store')||null};
       const {error}=await db.from('pro_ebay_settings').upsert({listing_id:listingId,...settings});
       if(error)throw error;
       setEbay(settings);
     }else{
       const kind=editing?.kind??text('kind');
       const values={listing_id:listingId,kind,intent:kind==='mat'?'trade':text('intent'),title:text('title'),catalog_id:catalogId||null,
         quantity:Number(data.get('quantity')),details:text('details'),active:data.has('active')};
       const query=db.from('pro_exchange_entries');
       const result=await (editing?query.update(values).eq('id',editing.id).eq('listing_id',listingId):query.insert(values)).select().single();
       if(result.error)throw result.error;
       const saved=result.data as ExchangeEntry;
       setEntries(current=>editing?current.map(entry=>entry.id===saved.id?saved:entry):[saved,...current]);
       form.reset();
       setEditing(null);
       setCatalogId('');setCatalogMatches([]);setCatalogQuery('');
     }
     setMessage('Saved.');
   }catch{setMessage('Could not save. Check the values and your listing access.');}
   finally{setBusy(false);}
 }

 return <section className={s.card}>
   <h3>{area==='auctions'?'Auctions':'Trademats & Want List'}</h3>
   {area==='auctions'?<p>Connect your active eBay auctions to this location’s Collect Again storefront.</p>:
     <p>Publish items available to trade and items this location wants to buy or trade for.</p>}
   {loading&&<p role="status">Loading settings…</p>}
   {message&&<p role="status">{message}</p>}
   {!loading&&!failed&&(area==='auctions'?<form className={s.form} onSubmit={save}>
     <label>eBay seller username<input name="seller" pattern={String.raw`[A-Za-z0-9_.\-]{1,64}`} maxLength={64} defaultValue={ebay?.seller_username??''}/>
       <small>Leave blank to hide the Auctions tab.</small>
     </label>
     <label>eBay auction category<select name="category" defaultValue={ebay?.category_id??'64482'}>
       {categories.map(([name,id])=><option key={id} value={id}>{name}</option>)}
     </select></label>
     <label>eBay Store URL <small>Optional link on your Pros profile</small>
       <input name="store" type="url" maxLength={300} placeholder="https://www.ebay.com/str/yourstore" defaultValue={ebay?.store_url??''}/>
     </label>
     <button className={s.primary} disabled={busy}>Save auction settings</button>
   </form>:<>
     <ul className={s.rows}>{entries.map(entry=><li key={entry.id}>
       <div><strong>{entry.title}</strong><small>{entry.kind==='mat'?'Trademat':'Want List'} · {exchangeIntent[entry.intent]} · {entry.active?'Published':'Hidden'}</small></div>
       <button type="button" className={s.secondary} disabled={busy} onClick={()=>{setEditing(entry);setCatalogId(entry.catalog_id??'');setCatalogMatches([]);setCatalogQuery('');}}>Edit</button>
     </li>)}</ul>
     <form key={editing?.id??'new'} className={s.form} onSubmit={save}>
       <h4>{editing?'Edit entry':'Add an entry'}</h4>
       <div className={s.fields}>
         {editing?<p>{editing.kind==='mat'?'Trademat':'Want List'}</p>:<label>List<select name="kind"><option value="want">Want List</option><option value="mat">Trademat</option></select></label>}
         {editing?.kind!=='mat'&&<label>Want List intent<select name="intent" defaultValue={editing?.intent??'either'}>
           {Object.entries(exchangeIntent).map(([value,label])=><option key={value} value={value}>{label}</option>)}
         </select></label>}
       </div>
       <div className={s.fields}>
         <label>Item name<input name="title" required maxLength={150} defaultValue={editing?.title}/></label>
         <label>Quantity<input name="quantity" type="number" required min={1} max={9999} defaultValue={editing?.quantity??1}/></label>
       </div>
       <details className={s.advanced}>
         <summary>Link an exact catalog item</summary>
         <label>Search catalog<input value={catalogQuery} onChange={event=>setCatalogQuery(event.target.value)}/></label>
         <button type="button" className={s.secondary} disabled={catalogQuery.trim().length<2||busy} onClick={()=>void findCatalog()}>Find matches</button>
         {(catalogId||catalogMatches.length>0)&&<label>Catalog item<select value={catalogId} onChange={event=>setCatalogId(event.target.value)}>
           <option value="">Unlinked</option>
           {catalogId&&!catalogMatches.some(item=>item.id===catalogId)&&<option value={catalogId}>Current linked item</option>}
           {catalogMatches.map(item=><option key={item.id} value={item.id}>{[item.name,item.item_number,item.edition].filter(Boolean).join(' · ')}</option>)}
         </select></label>}
       </details>
       <label>Details<textarea name="details" maxLength={1000} placeholder="Year, set, player, condition, grade, or trade terms" defaultValue={editing?.details}/></label>
       <label className={s.checkbox}><input name="active" type="checkbox" defaultChecked={editing?.active??true}/> Show on the Pros profile</label>
       <div className={s.actions}><button className={s.primary} disabled={busy}>{editing?'Save entry':'Add entry'}</button>
       {editing&&<button type="button" className={s.secondary} onClick={()=>{setEditing(null);setCatalogId('');setCatalogMatches([]);setCatalogQuery('');}}>Cancel</button>}</div>
     </form>
   </>)}
 </section>;
}
