'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import {capabilityLabels,type Capability} from '@/lib/pros';
import s from './pros.module.css';
import layout from './my-businesses.module.css';

type Settings={capabilities:Capability[];specialties:string[];business_policies:string;buying_now:string;marketplace_handles:string[]};
type Event={id:string;title:string;starts_at:string};
type Correction={id:string;body:string;created_at:string};
const split=(value:FormDataEntryValue|null)=>[...new Set(String(value??'').split('\n').map(x=>x.trim()).filter(Boolean))];
export default function ProProfileSettings({listingId}:{listingId:string}){
 const [settings,S]=useState<Settings|null>(null),[corrections,C]=useState<Correction[]>([]);
 const [photos,P]=useState<string[]>([]),[events,V]=useState<Event[]>([]);
 const [message,M]=useState(''),[busy,B]=useState(false);
 useEffect(()=>{
   let live=true;
   const db=getSupabase();
   void Promise.all([
     db.from('directory_listings').select('capabilities,specialties,business_policies,buying_now,marketplace_handles').eq('id',listingId).single(),
     db.from('pro_corrections').select('id,body,created_at').eq('listing_id',listingId).order('created_at',{ascending:false}).limit(50),
     db.from('directory_photos').select('url').eq('listing_id',listingId).order('position'),
     db.from('directory_events').select('id,title,starts_at').eq('listing_id',listingId).eq('published',true)
       .gte('starts_at',new Date().toISOString()).order('starts_at'),
   ]).then(([profile,updates,gallery,calendar])=>{
     if(!live)return;
     if(profile.error||updates.error)M(profile.error?.message??updates.error!.message);
     if(profile.data)S(profile.data);
     C(updates.data??[]);
     P((gallery.data??[]).map(photo=>photo.url));
     V(calendar.data??[]);
   });
   return ()=>{live=false;};
 },[listingId]);
 async function save(e:FormEvent<HTMLFormElement>){
   e.preventDefault();B(true);M('');
   const form=new FormData(e.currentTarget);
   try{
     const result=await getSupabase().rpc('ca_pro_profile_save',{
       l:listingId,caps:form.getAll('capabilities'),specs:split(form.get('specialties')),
       policies:String(form.get('policies')??''),buying:String(form.get('buying')??''),handles:split(form.get('handles')),
     });
     if(result.error)throw result.error;
     M('Pros profile saved.');
   }catch(e){M((e as Error).message);}finally{B(false);}
 }
 async function saveExtra(e:FormEvent<HTMLFormElement>,kind:'gallery'|'event'){
   e.preventDefault();if(busy)return;
   const form=e.currentTarget,data=new FormData(form);
   B(true);M('');
   try{
     const db=getSupabase();
     const params=kind==='gallery'?{l:listingId,photos:split(data.get('photos'))}:
       {l:listingId,title:String(data.get('title')),starts:new Date(String(data.get('starts'))).toISOString(),
        description:String(data.get('description')||'')};
     const result=await db.rpc('ca_pro_'+kind,params);
     if(result.error)throw result.error;
     if(kind==='event'){
       form.reset();
       const dates=await db.from('directory_events').select('id,title,starts_at').eq('listing_id',listingId)
         .eq('published',true).gte('starts_at',new Date().toISOString()).order('starts_at');
       if(dates.error)throw dates.error;
       V(dates.data??[]);
     }
     M(kind==='gallery'?'Gallery saved.':'Event published.');
   }catch(e){M((e as Error).message);}finally{B(false);}
 }
 async function unpublish(id:string){
   B(true);M('');
   try{
     const r=await getSupabase().rpc('ca_pro_event_unpublish',{l:listingId,e:id});
     if(r.error)throw r.error;
     V(rows=>rows.filter(event=>event.id!==id));M('Event unpublished.');
   }catch(e){M((e as Error).message);}finally{B(false);}
 }
 return <section className={layout.advanced}><h3>Services & specialties</h3>
   {settings&&<form className={s.form} onSubmit={save}>
     <fieldset className={layout.checklist}><legend>Services this location offers</legend>
       {Object.entries(capabilityLabels).map(([key,label])=><label key={key} className={layout.checkbox}>
         <input name="capabilities" type="checkbox" value={key} defaultChecked={settings.capabilities.includes(key as Capability)}/> {label}
       </label>)}
     </fieldset>
     <label>Collectible specialties, one per line<textarea name="specialties" defaultValue={settings.specialties.join('\n')}/></label>
     <label>How you do business<textarea name="policies" maxLength={4000} defaultValue={settings.business_policies}/></label>
     <label>What you’re buying now<textarea name="buying" maxLength={4000} defaultValue={settings.buying_now}/></label>
     <label>Featured Marketplace product handles, one per line<textarea name="handles" defaultValue={settings.marketplace_handles.join('\n')}/></label>
     <button className={layout.primary} disabled={busy}>Save services & specialties</button>
   </form>}
   {settings&&<>
     <details className={layout.profileExtra}><summary>Photo gallery</summary><form className={s.form} onSubmit={e=>void saveExtra(e,'gallery')}>
       <label>Business gallery image URLs, one per line
         <textarea name="photos" defaultValue={photos.join('\n')}/>
       </label>
       <button className={s.secondary} disabled={busy}>Save gallery</button>
     </form></details>
     <details className={layout.profileExtra}><summary>Upcoming events</summary><form className={s.form} onSubmit={e=>void saveExtra(e,'event')}>
       <label>Event name<input name="title" required maxLength={150}/></label>
       <label>Start in your local time<input name="starts" type="datetime-local" required/></label>
       <label>Event details<textarea name="description" maxLength={2000}/></label>
       <button className={s.secondary} disabled={busy}>Publish event</button>
     </form>
     {events.map(event=><div className={s.row} key={event.id}>
       <span>{event.title} · {new Date(event.starts_at).toLocaleString()}</span>
       <button className={s.secondary} type="button" disabled={busy} onClick={()=>void unpublish(event.id)}>Unpublish</button>
     </div>)}</details>
   </>}
   {message&&<p role="status">{message}</p>}
   <details className={layout.profileExtra}><summary>Suggested corrections</summary>
   {corrections.length?corrections.map(item=><article className={s.review} key={item.id}>
     <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleDateString()}</time><p>{item.body}</p>
   </article>):<p className={s.muted}>No corrections received.</p>}</details>
 </section>;
}
