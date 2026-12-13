'use client';

import {useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import s from './my-businesses.module.css';

type Request={id:string;item_id:string;listing_id:string;item_name:string;status:string};
type Dealer={id:string;name:string};
const statusLabels:Record<string,string>={requested:'Requested',active:'On consignment',declined:'Declined',withdrawn:'Withdrawn',returned:'Returned'};

export function CollectibleConsignmentBadge({itemId}:{itemId:string}){
 const [dealer,setDealer]=useState('');
 useEffect(()=>{
   let live=true;
   void getSupabase().rpc('ca_active_item_consignment',{p_item:itemId}).then(({data})=>{
     if(live)setDealer(typeof data==='string'?data:'');
   });
   return()=>{live=false;};
 },[itemId]);
 return dealer?<small>On consignment with {dealer}</small>:null;
}

export function CollectibleAvailability({itemId,availability,onChange}:{itemId:string;availability:string;onChange:()=>Promise<void>}){
 const db=getSupabase();
 const [open,setOpen]=useState(false);
 const [request,setRequest]=useState<Request|null>(null);
 const [dealers,setDealers]=useState<Dealer[]>([]);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);

 async function load(){
   const [row,choices]=await Promise.all([
     db.from('collection_consignments').select('*').eq('item_id',itemId).in('status',['requested','active']).maybeSingle(),
     db.rpc('ca_available_consignment_dealers'),
   ]);
   if(row.error||choices.error)throw new Error('Could not load consignment settings.');
   setRequest(row.data);
   setDealers(choices.data??[]);
 }

 async function save(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const data=new FormData(event.currentTarget);
   setBusy(true);setMessage('');
   try{
     const result=request
       ?await db.rpc('ca_collection_consignment_action',{p_id:request.id,p_action:'withdrawn'})
       :data.get('availability')==='consign'
       ?await db.rpc('ca_request_collection_consignment',{p_item:itemId,p_listing:data.get('listing')})
       :await db.from('collection_items').update({availability:data.get('availability')}).eq('id',itemId);
     if(result.error)throw result.error;
     await Promise.all([load(),onChange()]);
     setMode('');
     setMessage('Availability saved.');
   }catch(error){setMessage((error as {message?:string}).message??'Could not save availability.');}
   finally{setBusy(false);}
 }

 const [mode,setMode]=useState('');
 return <details onToggle={event=>{
   if(!event.currentTarget.open||open)return;
   setBusy(true);
   void load().then(()=>setOpen(true)).catch(error=>setMessage(error.message)).finally(()=>setBusy(false));
 }}>
   <summary>Trade & consignment</summary>
   {message&&<p role="status">{message}</p>}
   {open&&<form key={request?.id??availability} className="account-form" onSubmit={save}>
     {request?<><p>{statusLabels[request.status]} · {dealers.find(dealer=>dealer.id===request.listing_id)?.name??'Consignment dealer'}</p>
       {request.status==='requested'&&<button disabled={busy}>Withdraw request</button>}
     </>:<>
       <label>Availability<select name="availability" defaultValue={availability} onChange={event=>setMode(event.target.value)}>
         <option value="collection">Collection only</option><option value="trade">Open to trade</option><option value="sale">For sale</option>
         {dealers.length>0&&<option value="consign">Consign with a dealer</option>}
       </select></label>
       {mode==='consign'&&<label>Dealer<select name="listing" required>
         {dealers.map(dealer=><option value={dealer.id} key={dealer.id}>{dealer.name}</option>)}
       </select></label>}
       <button className="primary" disabled={busy}>Save availability</button>
     </>}
   </form>}
 </details>;
}

export default function DealerConsignments({listingId}:{listingId:string}){
 const db=getSupabase();
 const [items,setItems]=useState<Request[]>([]);
 const [message,setMessage]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
   let live=true;
   void db.from('collection_consignments').select('*').eq('listing_id',listingId)
    .in('status',['requested','active']).order('created_at',{ascending:false}).then(({data,error})=>{
     if(!live)return;
     setItems(data??[]);
     if(error)setMessage('Could not load consignments.');
     setLoading(false);
   });
   return()=>{live=false;};
 },[db,listingId,revision]);

 async function change(id:string,action:string){
   setBusy(true);setMessage('');
   try{
     const {error}=await db.rpc('ca_collection_consignment_action',{p_id:id,p_action:action});
     if(error)throw error;
     setMessage('Consignment updated.');
     setRevision(value=>value+1);
   }catch(error){setMessage((error as {message?:string}).message??'Could not update consignment.');}
   finally{setBusy(false);}
 }
 return <section className={s.card}>
   <h3>Consignments</h3>
   <p role="status">{loading?'Loading consignments…':message||(!items.length?'No open consignments.':'')}</p>
   <ul className={s.rows}>{items.map(item=><li key={item.id}>
     <div><strong>{item.item_name}</strong><small>{statusLabels[item.status]}</small></div>
     <div className={s.actions}>{item.status==='requested'?<>
       <button type="button" className={s.primary} disabled={busy} onClick={()=>void change(item.id,'active')}>Accept</button>
       <button type="button" className={s.secondary} disabled={busy} onClick={()=>void change(item.id,'declined')}>Decline</button>
     </>:<button type="button" className={s.secondary} disabled={busy} onClick={()=>void change(item.id,'returned')}>Mark returned</button>}</div>
   </li>)}</ul>
 </section>;
}
