'use client';
import Link from 'next/link';
import {useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import {uploadCollectorMedia} from '@/lib/collector-media';
import type {Listing} from '@/lib/directory';
import type {ExchangeEntry} from '@/lib/pro-commerce';
import {inquiryLabels,type Intent} from '@/lib/pros';
import s from './pros.module.css';

type OwnedItem={id:string;name:string;category:string;year:number|null};
const support:Partial<Record<Intent,string>>={buy:'sell',sell:'buy'};
export type ExchangeTarget={want?:ExchangeEntry;mat?:ExchangeEntry};
export default function ProContact({listing,exchange,mats=[],ebayStoreUrl}:{
 listing:Listing;exchange?:ExchangeTarget|null;mats?:ExchangeEntry[];ebayStoreUrl?:string|null;
}){
 const [matId,setMatId]=useState(exchange?.mat?.id??'');
 const [booking,J]=useState(false);
 const [available,A]=useState<boolean|null>(null),[open,O]=useState(Boolean(exchange)),[intent,I]=useState<Intent>(exchange?(exchange.mat||exchange.want?.intent==='trade'?'trade':'sell'):'general');
 const [items,D]=useState<OwnedItem[]>([]),[picked,P]=useState<string[]>([]),[picker,K]=useState(false);
 const [query,F]=useState(''),[busy,B]=useState(false),[error,E]=useState(''),[sent,S]=useState('');
 const [backs,G]=useState<Record<string,File|undefined>>({});
 const [photo,H]=useState<File|null>(null);
 useEffect(()=>{
   let active=true;
   void getSupabase().rpc('ca_pro_contactable',{l:listing.id}).then(r=>{
     if(active){A(Boolean(r.data));if(r.error)E('Contact availability could not be checked.');}
   });
   return ()=>{active=false;};
 },[listing.id]);
 const share=['sell','trade','consign','appraise','grade'].includes(intent);
 const options:Intent[]=exchange?(exchange.mat||exchange.want?.intent==='trade'?['trade']:exchange.want?.intent==='buy'?['sell']:['sell','trade']):(Object.keys(inquiryLabels) as Intent[]).filter(key=>key!=='appointment'&&(key==='general'||!listing.capabilities?.length||
   listing.capabilities.some(cap=>cap===(support[key]??key))));
 async function loadItems(){
   if(picker){K(false);return;}
   B(true);E('');
   try{
     const db=getSupabase();
     const {data:{user}}=await db.auth.getUser();
     if(!user)throw new Error('Sign in to share your collection.');
     const owned:OwnedItem[]=[];
     for(let offset=0;;offset+=500){
       const r=await db.from('collection_items').select('id,name,category,year,collections!inner(owner_id)')
         .eq('collections.owner_id',user.id).order('name').order('id').range(offset,offset+499);
       if(r.error)throw r.error;
       owned.push(...r.data);
       if(r.data.length<500)break;
     }
     D(owned);K(true);
   }catch(e){E((e as Error).message);}finally{B(false);}
 }
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();if(busy)return;
   const form=e.currentTarget, f=new FormData(form);
   const body=[String(f.get('message')||'').trim(),
     ...['Quantity','Condition','What I want','Handoff'].map(label=>f.get(label)?`${label}: ${f.get(label)}`:'')].filter(Boolean).join('\n');
   if(!body&&!exchange)return;
   if(exchange&&!picked.length){E('Select at least one item from My Collection.');return;}
   B(true);E('');
   try{
     const asset=share?await uploadCollectorMedia(photo):null;
     const backPaths:Record<string,string>={};
     if(share)for(const id of picked){
       const file=backs[id];
       if(file){
         const path=await uploadCollectorMedia(file);
         if(path)backPaths[id]=path;
       }
     }
     const args={l:listing.id,kind:intent,body,items:share?picked:[],photo:asset,backs:backPaths};
     const r=exchange?await getSupabase().rpc('ca_pro_exchange_offer',{
       ...args,wanted:exchange.want?.id??null,offered_by_dealer:intent==='trade'?matId||null:null,
     }):await getSupabase().rpc('ca_pro_inquiry',args);
     if(r.error)throw r.error;
     S(r.data);O(false);P([]);K(false);H(null);G({});form.reset();
   }catch(e){E((e as Error).message);}finally{B(false);}
 }
 async function appointment(e:FormEvent<HTMLFormElement>){
   e.preventDefault();if(busy)return;
   const f=new FormData(e.currentTarget);
   B(true);E('');
   try{
     const preferred=new Date(String(f.get('preferred')??''));
     const r=await getSupabase().rpc('ca_pro_appointment',{
       l:listing.id,preferred:preferred.toISOString(),note:String(f.get('note')??'').trim(),
     });
     if(r.error)throw r.error;
     J(false);S(r.data);
   }catch(e){E((e as Error).message);}finally{B(false);}
 }
 const address=listing.directory_locations?.slice().sort((a,b)=>Number(!a.address)-Number(!b.address)
   ||(a.id??'').localeCompare(b.id??''))[0]?.address;
 const location=[address,[listing.city,listing.region].filter(Boolean).join(', '),listing.postal_code].filter(Boolean).join(', ');
 const directions=location?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(location):'';
 return <section className={s.panel} id="contact">
   <h2>Contact this business</h2>
   <div className={s.actions}>
     {listing.phone&&<a href={`tel:${listing.phone}`}>{listing.phone}</a>}
     {listing.website_url&&<a href={listing.website_url} target="_blank" rel="noreferrer">Website</a>}
     {ebayStoreUrl&&<a href={ebayStoreUrl} target="_blank" rel="noreferrer">View eBay Store</a>}
     {listing.email&&<a href={`mailto:${listing.email}`}>Email</a>}
     {!listing.online_only&&directions&&<a href={directions} target="_blank" rel="noreferrer">Directions</a>}
   </div>
   {location&&<p className={s.muted}>{location}</p>}
   <div className={s.actions}>
     {available&&<button className={s.button} type="button" aria-expanded={open} onClick={()=>{O(!open);J(false);}}>Contact business</button>}
     {available&&listing.appointment_booking_enabled&&!listing.online_only&&<button className={s.secondary} type="button"
       aria-expanded={booking} onClick={()=>{J(!booking);O(false);}}>Request an appointment</button>}
     <Link href="/community/inquiries">My inquiries</Link>
     {available===false&&<Link href={`/pros/${listing.slug}/claim`}>Claim this business</Link>}
   </div>
   {booking&&<form className={s.form} onSubmit={appointment}>
     <label>Preferred date and time<input type="datetime-local" name="preferred" required/></label>
     <label>What are you visiting for?<textarea name="note" required maxLength={2000}/></label>
     <p className={s.muted}>The business will confirm the time in My inquiries.</p>
     <button className={s.button} disabled={busy}>Send appointment request</button>
   </form>}
   {open&&available&&<form className={s.form} onSubmit={submit}>
     {exchange&&<p>Offering for <strong>{exchange.want?.title??exchange.mat?.title}</strong></p>}
     {exchange?.want&&intent==='trade'&&!!mats.length&&<label>Requested Trademat item<select value={matId} onChange={e=>setMatId(e.target.value)}>
       <option value="">Open to offers</option>{mats.map(mat=><option value={mat.id} key={mat.id}>{mat.title}</option>)}
     </select></label>}
     <label>What are you contacting them about?<select value={intent} onChange={e=>I(e.target.value as Intent)}>
       {options.map(key=><option key={key} value={key}>{exchange&&key==='sell'?'Offer to sell':exchange&&key==='trade'?'Offer to trade':inquiryLabels[key]}</option>)}
     </select></label>
     {share&&<>
       <label>Approximate quantity<input name="Quantity" maxLength={40}/></label>
       <label>Condition notes<input name="Condition" maxLength={150}/></label>
       {intent==='trade'&&<label>What do you want in return?<input name="What I want" maxLength={200}/></label>}
       <label>Preferred handoff<select name="Handoff"><option value="">Any</option><option>Local drop-off</option><option>Ship</option></select></label>
       <button type="button" className={s.secondary} onClick={()=>void loadItems()} disabled={busy}>Send from My Collection ({picked.length})</button>
       {picker&&<><label>Find in my collection<input value={query} onChange={e=>F(e.target.value)}/></label>
       <div className={s.picker}>
         {!items.length&&<span>No items in your collection yet.</span>}
         {items.filter(item=>`${item.name} ${item.category} ${item.year??''}`.toLowerCase().includes(query.trim().toLowerCase())).map(item=>
           <label key={item.id}><input type="checkbox" checked={picked.includes(item.id)} disabled={!picked.includes(item.id)&&picked.length>=25}
             onChange={e=>P(e.target.checked?[...picked,item.id]:picked.filter(id=>id!==item.id))}/>{[item.name,item.category,item.year].filter(Boolean).join(' · ')}</label>)}
       </div></>}
       {picked.map(id=><label key={id}>Back photo for {items.find(item=>item.id===id)?.name??'selected item'}
         <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>G({...backs,[id]:e.target.files?.[0]})}/>
       </label>)}
       <label>Additional photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>H(e.target.files?.[0]??null)}/></label>
     </>}
     <label>Message<textarea name="message" required={!exchange} maxLength={exchange?2900:3400}/></label>
     <button className={s.button} disabled={busy}>{busy?'Working…':'Send inquiry'}</button>
   </form>}
   {error&&<p className={s.error} role="alert">{error}</p>}
   {sent&&<p role="status">Inquiry sent. <Link href={`/community/inquiries?thread=${sent}`}>View conversation</Link></p>}
 </section>;
}
