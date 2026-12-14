'use client';

import Link from 'next/link';
import {Bell,MessageCircle,UserRound,ListChecks} from 'lucide-react';
import {Settings} from 'lucide-react';
import NotificationUnread from '@/components/notification-unread';
import BusinessBranding from '@/components/business-branding';
import {Manrope,Inter} from 'next/font/google';
const headingFont=Manrope({subsets:['latin'],variable:'--bc-heading'});
const bodyFont=Inter({subsets:['latin'],variable:'--bc-body'});
import {useEffect,useState} from 'react';
import {Building2,MapPin,ShoppingBag,Users,Inbox,Plus,Repeat2} from 'lucide-react';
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

 {id:'trade',label:'Trademats',icon:Repeat2},
 {id:'want',label:'Want list',icon:ListChecks},
 {id:'team',label:'Team access',icon:Users},
 {id:'inbox',label:'Business inbox',icon:Inbox},
 {id:'settings',label:'Account settings',icon:Settings},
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

 return <main className={`${styles.page} ${styles.dashboardV2} ${headingFont.variable} ${bodyFont.variable}`}>
   <div className={styles.accountTools}><Link href="/community/messages" aria-label="Messages"><MessageCircle size={22}/></Link><Link href="/community/notifications" aria-label="Notifications"><Bell size={22}/><NotificationUnread/></Link><details><summary aria-label="Account"><UserRound size={24}/></summary><button onClick={async()=>{const {error}=await db.auth.signOut();if(error){setLoadError(error.message);return;}window.location.assign('/business/login');}}>Sign out</button></details></div>
   
   {!loading && claims.some(claim=>claim.status!=='approved') && <section className={styles.card}><h2>Business applications</h2>{claims.filter(claim=>claim.status!=='approved').map(claim=><p key={claim.id}>{new Date(claim.created_at).toLocaleDateString()} · {claim.status==='pending'?'Awaiting verification':claim.status==='approved'?'Approved':'Not approved'}</p>)}</section>}
   {loading?<p role="status">Loading your businesses…</p>:loadError?<p role="alert">{loadError}</p>:business?
     <BusinessWorkspace key={business.id} business={business} businesses={businesses} onSelect={setSelectedId}
       onSave={updated=>setBusinesses(items=>items.map(item=>item.id===updated.id?updated:item))}/>: 
     <section className={styles.card}>
       <h2>No assigned businesses</h2><Link href="/business/verify" className={styles.primary}>Add or claim a business</Link>
       <p>Find your listing in Pros and submit a claim. It will appear here once your access is approved.</p>
     </section>}
   
 </main>;
}

function BusinessWorkspace({business,businesses,onSelect,onSave}:{
 business:Business;businesses:Business[];onSelect:(id:string)=>void;onSave:(business:Business)=>void;
}){
 const db=getSupabase();
 const manager=business.role==='manager';
 const [section,setSection]=useState<Section|'overview'|'verification'>('overview');
 const [dashboard,setDashboard]=useState<{status:string;products?:number;marketplace?:string}|null>(null);
 const [dashboardError,setDashboardError]=useState(false);
 const approved=dashboard?.status==='approved';
 const allowed=(id:Section)=>manager?(approved||id==='profile'||id==='location'):(approved&&id==='inbox');
 const currentSection=section==='overview'||(!approved&&section==='verification')||(section!=='verification'&&allowed(section))?section:'overview';
 useEffect(()=>{let active=true;async function load(){try{const {data}=await db.auth.getSession();if(!data.session)throw Error();const r=await fetch(`/api/business/dashboard?listingId=${encodeURIComponent(business.id)}`,{headers:{Authorization:`Bearer ${data.session.access_token}`},cache:'no-store'});if(!r.ok)throw Error();const value=await r.json();if(active){setDashboard(value);setDashboardError(false);}}catch{if(active){setDashboard(null);setDashboardError(true);}}}void load();const timer=setInterval(load,30000);return()=>{active=false;clearInterval(timer);};},[business.id,db]);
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
   if(approved)void load();
   return()=>{active=false;};
 },[business.id,db,manager,refresh,approved]);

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
     <Link href="/pros/my-businesses" className={styles.railBrand}>collect<br/>again<span>.</span><small>BUSINESS CENTER</small></Link>
     <label className={styles.businessPicker}>Your businesses
       <select value={business.id} onChange={event=>onSelect(event.target.value)}>
         {businesses.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
       </select>
     </label>
     <Link className={styles.claimLink} href="/business/verify">+ Add or claim a business</Link>
     <nav aria-label="Business settings" className={styles.nav}>
       <button aria-current={currentSection==='overview'?'true':undefined} onClick={()=>setSection('overview')}><Building2 size={18}/>Overview</button>
       {!approved&&<button aria-current={currentSection==='verification'?'true':undefined} onClick={()=>setSection('verification')}><Users size={18}/>Verification</button>}
       {sections.filter(item=>allowed(item.id)).map(({id,label,icon:Icon})=>
         <button type="button" key={id} aria-current={id===section?'true':undefined} onClick={()=>setSection(id)}>
           <Icon size={18} aria-hidden="true"/>{label}
         </button>)}
     </nav>
   </aside>
   <div className={styles.content}>
     {currentSection!=='marketplace'&&<header className={styles.businessHeader}><h2>{business.name}</h2><span>{manager?'Manager':'Representative'}</span></header>}
     {(currentSection==='overview'||currentSection==='verification')&&<section className={styles.card}>
       <h3>{dashboardError?'Verification status unavailable':!dashboard?'Checking verification…':approved?'Business overview':dashboard.status==='pending'?'Your business is awaiting verification':dashboard.status==='rejected'?'Verification not approved':'Business verification required'}</h3>
       {!approved?<><p>{dashboard?.status==='pending'?'Your application is under review. Marketplace and additional business tools become available after approval.':'Complete business verification before accessing marketplace tools.'}</p>{dashboard?.status!=='pending'&&<Link className={styles.primary} href="/business/verify">Business verification</Link>}</>:<><p>Manage your business performance and connected sales channels.</p>{currentSection==='overview'&&<><div className={styles.metricGrid}>{[['Available for payout','—'],['Pending payouts','—'],['Net sales (30 days)','—'],['Orders (30 days)','—'],['Marketplace products',dashboard?.products??'—']].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div><p>Financial metrics appear when their data sources are connected. A dash means unavailable.</p>{manager&&<button className={styles.primary} onClick={()=>setSection('marketplace')}>Manage marketplace</button>}</>}</>}
     </section>}
     {manager&&<>
       <section className={styles.card} hidden={currentSection!=='profile'}>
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
         <div className={styles.subsection}><BusinessBranding listingId={business.id}/></div><div className={styles.subsection}><ProProfileSettings listingId={business.id}/></div>
       </section>
       <div hidden={currentSection!=='location'}><ProLocationSettings listingId={business.id}/></div>
       {approved&&currentSection==='marketplace'&&<ProMercurSettings listingId={business.id}/>}
       {approved&&currentSection==='settings'&&<section className={styles.card}><h2>Account settings</h2><div className={styles.subsection}><h3>Shopify integration</h3><ProShopifySettings listingId={business.id}/></div><div className={styles.subsection}><h3>eBay integration</h3><ProCommerceSettings listingId={business.id} area="auctions"/></div></section>}
       
       {approved&&currentSection==='trade'&&<div><ProCommerceSettings listingId={business.id} area="trade"/></div>}
       {approved&&currentSection==='want'&&<ProCommerceSettings key="want" listingId={business.id} area="want"/>}
       
       <section className={styles.card} hidden={!approved||currentSection!=='team'}>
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
     <section className={styles.card} hidden={!approved||currentSection!=='inbox'}>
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
