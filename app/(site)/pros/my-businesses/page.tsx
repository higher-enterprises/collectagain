'use client';

import Link from 'next/link';
import {useEffect,useState} from 'react';
import {Building2,MapPin,ShoppingBag,Users,Inbox,Plus,Gavel,Repeat2,PackageCheck} from 'lucide-react';
import DealerConsignments from '@/components/collection-consignment';
import ProCommerceSettings from '@/components/pro-commerce-settings';
import ProMercurSettings from '@/components/pro-mercur-settings';
import ProShopifySettings from '@/components/pro-shopify-settings';
import ProLocationSettings from '@/components/pro-location-settings';
import ProProfileSettings from '@/components/pro-profile-settings';
import {getSupabase} from '@/lib/supabase';
import styles from '@/components/my-businesses.module.css';

type Business={id:string;name:string;description:string|null;website_url:string|null;role:string};
type Inquiry={id:string;status:string;assigned_to:string|null;created_at:string};
type Member={user_id:string;role:string};
const statuses=['open','pending','resolved'];
const sections=[
 {id:'profile',label:'Business profile',icon:Building2},
 {id:'location',label:'Location & hours',icon:MapPin},
 {id:'marketplace',label:'Marketplace',icon:ShoppingBag},
 {id:'shopify',label:'Shopify store',icon:ShoppingBag},
 {id:'auctions',label:'Auctions',icon:Gavel},
 {id:'trade',label:'Trademats & Want List',icon:Repeat2},
 {id:'consignments',label:'Consignments',icon:PackageCheck},
 {id:'team',label:'Team access',icon:Users},
 {id:'inbox',label:'Business inbox',icon:Inbox},
] as const;
type Section=typeof sections[number]['id'];

export default function Page(){
 const db=getSupabase();
 const [businesses,setBusinesses]=useState<Business[]>([]);
 const [selectedId,setSelectedId]=useState('');
 const [loading,setLoading]=useState(true);
 const [loadError,setLoadError]=useState('');
 const [claims,setClaims]=useState<{id:string;status:string;created_at:string}[]>([]);
 const business=businesses.find(item=>item.id===selectedId)??businesses[0];

 useEffect(()=>{
   let active=true;
   let revision=0;
   async function load(){
     const request=++revision;
     const {data:{user}}=await db.auth.getUser();
     const [result,claimResult]=await Promise.all([db.rpc('ca_my_businesses'),db.from('business_claims').select('id,status,created_at').eq('claimant_id',user?.id??'00000000-0000-0000-0000-000000000000').order('created_at',{ascending:false})]);
     if(!active||revision!==request)return;
     setBusinesses(result.data??[]);
     setClaims(claimResult.data??[]);
     setLoadError(result.error?'Could not load your businesses. Refresh the page to try again.':'');
     setLoading(false);
   }
   const {data:{subscription}}=db.auth.onAuthStateChange(event=>{
     if(event==='INITIAL_SESSION'||event==='SIGNED_IN'||event==='SIGNED_OUT'){
       if(event==='SIGNED_OUT'){
         ++revision;
         setBusinesses([]);
         setClaims([]);
         setSelectedId('');
         setLoading(false);
         return;
       }
       void Promise.resolve().then(load);
     }
   });
   return()=>{active=false;subscription.unsubscribe();};
 },[db]);

 return <main className={styles.page}>
   <header className={styles.heading}>
     <div><Link className={styles.back} href="/pros">← Pros</Link><h1>My Businesses</h1></div>
     <Link className={styles.secondary} href="/business/verify"><Plus size={16}/> Find a business to claim</Link>
   </header>
   {!loading && claims.length>0 && <section className={styles.card}><h2>Business applications</h2>{claims.map(claim=><p key={claim.id}>{new Date(claim.created_at).toLocaleDateString()} · {claim.status==='pending'?'Awaiting verification':claim.status==='approved'?'Approved':'Not approved'}</p>)}</section>}
   {loading?<p role="status">Loading your businesses…</p>:loadError?<p role="alert">{loadError}</p>:business?
     <BusinessWorkspace key={business.id} business={business} businesses={businesses} onSelect={setSelectedId}
       onSave={updated=>setBusinesses(items=>items.map(item=>item.id===updated.id?updated:item))}/>: 
     <section className={styles.card}>
       <h2>No assigned businesses</h2>
       <p>Find your listing in Pros and submit a claim. It will appear here once your access is approved.</p>
     </section>}
   <Link className={styles.secondary} href="/business/verify">Claim or add another business</Link>
 </main>;
}

function BusinessWorkspace({business,businesses,onSelect,onSave}:{
 business:Business;businesses:Business[];onSelect:(id:string)=>void;onSave:(business:Business)=>void;
}){
 const db=getSupabase();
 const manager=business.role==='manager';
 const [section,setSection]=useState<Section>(manager?'profile':'inbox');
 const [messages,setMessages]=useState<Partial<Record<Section,string>>>({});
 const [busy,setBusy]=useState(false);
 const [inquiries,setInquiries]=useState<Inquiry[]>([]);
 const [team,setTeam]=useState<Member[]>([]);
 const [staffLoaded,setStaffLoaded]=useState(false);
 const [refresh,setRefresh]=useState(0);

 useEffect(()=>{
   let active=true;
   async function load(){
     const [inbox,representatives]=await Promise.all([
       db.from('commercial_inquiries').select('id,status,assigned_to,created_at').eq('listing_id',business.id)
        .order('created_at',{ascending:false}).limit(500),
       manager?db.rpc('ca_business_team',{l:business.id}):Promise.resolve({data:[],error:null}),
     ]);
     if(!active)return;
     setInquiries(inbox.data??[]);
     setTeam(representatives.data??[]);
     setStaffLoaded(true);
     setMessages(current=>({...current,
       ...(inbox.error?{inbox:inbox.error.message}:{}),
       ...(representatives.error?{team:representatives.error.message}:{}),
     }));
   }
   void load();
   return()=>{active=false;};
 },[business.id,db,manager,refresh]);

 async function save(area:Section,fn:string,args:Record<string,unknown>,success:string){
   setBusy(true);
   setMessages(current=>({...current,[area]:''}));
   try{
     const {error}=await db.rpc(fn,args);
     if(error)throw error;
     setMessages(current=>({...current,[area]:success}));
     return true;
   }catch(error){
     setMessages(current=>({...current,[area]:(error as {message?:string}).message??'Could not save changes.'}));
     return false;
   }finally{setBusy(false);}
 }

 return <div className={styles.workspace}>
   <aside className={styles.sidebar}>
     <label className={styles.businessPicker}>Your businesses
       <select value={business.id} onChange={event=>onSelect(event.target.value)}>
         {businesses.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
       </select>
     </label>
     <nav aria-label="Business settings" className={styles.nav}>
       {sections.filter(item=>manager||item.id==='inbox').map(({id,label,icon:Icon})=>
         <button type="button" key={id} aria-current={id===section?'true':undefined} onClick={()=>setSection(id)}>
           <Icon size={18} aria-hidden="true"/>{label}
         </button>)}
     </nav>
   </aside>
   <div className={styles.content}>
     <header className={styles.businessHeader}><h2>{business.name}</h2><span>{manager?'Manager':'Representative'}</span></header>
     {manager&&<>
       <section className={styles.card} hidden={section!=='profile'}>
         <h3>Business profile</h3>
         <p>Update the information collectors see on your Pros listing.</p>
         <form className={styles.form} onSubmit={async event=>{
           event.preventDefault();
           const data=new FormData(event.currentTarget);
           const name=String(data.get('name')).trim(),description=String(data.get('description')),website=String(data.get('website')).trim();
           if(await save('profile','ca_business_update',{l:business.id,n:name,d:description,w:website},'Business profile saved.'))
             onSave({...business,name,description,website_url:website||null});
         }}>
           <div className={styles.fields}>
             <label>Business name<input name="name" required maxLength={150} defaultValue={business.name}/></label>
             <label>Website<input name="website" type="url" placeholder="https://example.com" defaultValue={business.website_url??''}/></label>
           </div>
           <label>About the business<textarea name="description" maxLength={4000} defaultValue={business.description??''}/></label>
           <div className={styles.actions}><button className={styles.primary} disabled={busy}>Save business profile</button>
           {messages.profile&&<p role="status">{messages.profile}</p>}</div>
         </form>
         <div className={styles.subsection}><ProProfileSettings listingId={business.id}/></div>
       </section>
       <div hidden={section!=='location'}><ProLocationSettings listingId={business.id}/></div>
       {section==='marketplace'&&<ProMercurSettings listingId={business.id}/>}
       <div hidden={section!=='shopify'}><ProShopifySettings listingId={business.id}/></div>
       <div hidden={section!=='auctions'}><ProCommerceSettings listingId={business.id} area="auctions"/></div>
       <div hidden={section!=='trade'}><ProCommerceSettings listingId={business.id} area="trade"/></div>
       <div hidden={section!=='consignments'}><DealerConsignments listingId={business.id}/></div>
       <section className={styles.card} hidden={section!=='team'}>
         <h3>Team access</h3>
         <p>Manage the Collect Again accounts that can represent this location.</p>
         {!staffLoaded&&<p role="status">Loading team…</p>}
         <ul className={styles.rows}>{team.map(member=><li key={member.user_id}>
           <div><strong>{member.role==='manager'?'Manager':'Employee'}</strong><small>{member.user_id}</small></div>
           {member.role==='employee'&&<button className={styles.secondary} disabled={busy} onClick={async()=>{
             if(await save('team','ca_business_employee',{l:business.id,u:member.user_id,a:'remove'},'Employee removed.'))setRefresh(value=>value+1);
           }}>Remove</button>}
         </li>)}</ul>
         <form className={styles.form} onSubmit={async event=>{
           event.preventDefault();
           const form=event.currentTarget;
           if(await save('team','ca_business_employee',{l:business.id,u:new FormData(form).get('employee'),a:'add'},'Employee added.')){
             form.reset();
             setRefresh(value=>value+1);
           }
         }}>
           <label>Employee profile ID<input required name="employee" placeholder="Collect Again profile UUID"/></label>
           <button className={styles.primary} disabled={busy}>Add employee</button>
         </form>
         {messages.team&&<p role="status">{messages.team}</p>}
       </section>
     </>}
     <section className={styles.card} hidden={section!=='inbox'}>
       <h3>Business inbox</h3>
       <div className={styles.counts}>{statuses.map(status=><span key={status}><strong>{inquiries.filter(item=>item.status===status).length}</strong> {status}</span>)}</div>
       {!staffLoaded?<p role="status">Loading inquiries…</p>:!inquiries.length&&!messages.inbox&&<p>No inquiries yet.</p>}
       {messages.inbox&&<p role="status">{messages.inbox}</p>}
       <ul className={styles.rows}>{inquiries.map(item=><li key={item.id}>
         <Link href={`/community/inquiries?thread=${item.id}`}>Inquiry <small>{new Date(item.created_at).toLocaleString()}</small></Link>
         <div className={styles.actions}>
           <label>Status<select disabled={busy} value={item.status} onChange={async event=>{
             const status=event.target.value;
             if(await save('inbox','ca_business_inquiry',{i:item.id,s:status,u:item.assigned_to},'Inquiry updated.'))
               setInquiries(items=>items.map(row=>row.id===item.id?{...row,status}:row));
           }}>{statuses.map(status=><option key={status}>{status}</option>)}</select></label>
           {manager&&<label>Assigned to<select disabled={busy} value={item.assigned_to??''} onChange={async event=>{
             const assigned_to=event.target.value||null;
             if(await save('inbox','ca_business_inquiry',{i:item.id,s:item.status,u:assigned_to},'Assignment updated.'))
               setInquiries(items=>items.map(row=>row.id===item.id?{...row,assigned_to}:row));
           }}><option value="">Unassigned</option>{team.map(member=><option key={member.user_id} value={member.user_id}>{member.user_id}</option>)}</select></label>}
         </div>
       </li>)}</ul>
     </section>
   </div>
 </div>;
}
