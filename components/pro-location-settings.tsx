'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import {locationTypeLabels,type Listing} from '@/lib/directory';
import {directoryStates} from '@/lib/directory-location';
import s from './pros.module.css';

export function proLocationValues(form:FormData){
 return Object.fromEntries(['type','visit','address','city','state','zip','phone','hours','confirmed']
   .map(key=>[key,form.get(key)??'']));
}

export function ProLocationFields({listing}:{listing?:Listing}){
 const [visit,V]=useState(listing?.visit_mode??'posted_hours');
 const place=listing?.directory_locations?.slice().sort((a,b)=>Number(!a.address)-Number(!b.address)
   ||(a.id??'').localeCompare(b.id??''))[0];
 return <>
   <label>Location type<select name="type" required defaultValue={listing?.location_type??''}>
     <option value="">Choose a location type</option>
     {Object.entries(locationTypeLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
   </select></label>
   <label>Public street address<input name="address" autoComplete="street-address" required minLength={5} maxLength={250} defaultValue={place?.address??''}/></label>
   <label>City<input name="city" required maxLength={100} autoComplete="address-level2" defaultValue={place?.city||listing?.city||''}/></label>
   <label>State<select name="state" required defaultValue={place?.region||listing?.region||''}>
     <option value="">Choose a state</option>
     {directoryStates.map(([code,name])=><option key={code} value={code}>{name}</option>)}
   </select></label>
   <label>ZIP code<input name="zip" required autoComplete="postal-code" pattern="[0-9]{5}(-[0-9]{4})?" defaultValue={place?.postal_code||listing?.postal_code||''}/></label>
   <label>Public business phone<input name="phone" required type="tel" autoComplete="tel" minLength={10} maxLength={30} defaultValue={listing?.phone??''}/></label>
   <label>Visit availability<select name="visit" value={visit} onChange={e=>V(e.target.value as typeof visit)}>
     <option value="posted_hours">Posted hours</option><option value="appointment_only">By appointment only</option>
   </select></label>
   {visit==='posted_hours'&&<label>Public business hours<textarea name="hours" required minLength={3} maxLength={1000} defaultValue={listing?.public_hours??''}/></label>}
   <label><span><input name="confirmed" value="true" type="checkbox" required/>These business details will be public. I’m responsible for any local permits and rules that apply to my business.</span></label>
 </>;
}

export default function ProLocationSettings({listingId}:{listingId:string}){
 const [listing,L]=useState<Listing|null>(null),[busy,B]=useState(false),[message,M]=useState('');
 useEffect(()=>{
   let active=true;
   void getSupabase().from('directory_listings').select('*,directory_locations(*)').eq('id',listingId).single()
     .then(r=>{if(active){if(r.data)L(r.data);if(r.error)M(r.error.message);}});
   return ()=>{active=false;};
 },[listingId]);
 async function save(e:FormEvent<HTMLFormElement>){
   e.preventDefault();B(true);M('');
   const p=proLocationValues(new FormData(e.currentTarget));
   try{
     const r=await getSupabase().rpc('ca_pro_location_save',{l:listingId,p});
     if(r.error)throw r.error;
     L(current=>current?{...current,location_type:p.type as Listing['location_type'],pro_public_ready:true}:current);
     M('Public location details saved.');
   }catch(e){M((e as Error).message);}finally{B(false);}
 }
 async function request(service:'booking'|'regus'){
   B(true);M('');
   try{
     const r=await getSupabase().rpc('ca_pro_service_request',{l:listingId,service});
     if(r.error)throw r.error;
     M(service==='booking'?'Booking upgrade request received.':'Regus workspace inquiry received.');
   }catch(e){M((e as Error).message);}finally{B(false);}
 }
 return <section className={s.panel}>
   <h2>Public business location</h2>
   {listing&&<form className={s.form} onSubmit={save}>
     <ProLocationFields listing={listing}/>
     <button className={s.button} disabled={busy}>Save public location</button>
   </form>}
   {listing?.location_type&&listing.location_type!=='online_only'&&<div className={s.actions}>
     {listing.appointment_booking_enabled?<span>Appointment requests enabled</span>:
       <button className={s.secondary} type="button" disabled={busy} onClick={()=>void request('booking')}>Request appointment booking upgrade</button>}
     {listing.location_type==='home_based'&&<button className={s.secondary} type="button" disabled={busy} onClick={()=>void request('regus')}>Ask about Regus workspace</button>}
   </div>}
   {message&&<p role="status">{message}</p>}
 </section>;
}
