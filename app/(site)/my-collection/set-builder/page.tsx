'use client';
import Link from 'next/link';
import {Images} from 'lucide-react';
import {resolveCollectorMedia} from '@/lib/collector-media';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import {addDealerOffers,allSetMatchSources,fetchDealerOffers,setMatchSources,setCardHref,type SetMatchSource} from '@/lib/set-match-search';
import s from '@/components/set-builder.module.css';

type Build={collection_id:string;collection_name:string;checklist_id:string;checklist_title:string};
type Choice={id:string;title:string;category:string};
type Collection={id:string;name:string};
type Copy={id:string;name:string;catalog_id:string|null;image_url:string|null};
type Offer={kind:'sale'|'auction';href:string;amount:number|null;currency:string|null};
type Slot={slot_id:string;slot_number:number;label:string;copies:number;collectors:number;trades:number;sales:number;auctions:number;image_url:string|null;
 own_candidates:{id:string;name:string;collection:string}[];catalog_options:{id:string;name:string}[];offers:Offer[];trade_catalog_id:string|null;dealer_trades:{slug:string;name:string;entry:string}[];reciprocal:{other:string;catalog:string;receive:string;give:string;give_name:string}|null};
function price(amount:number,currency:string){
 return currency==='USD'?new Intl.NumberFormat('en-US',{style:'currency',currency}).format(amount):`${currency} ${amount.toFixed(2)}`;
}
function CardVisual({copyImage,catalogImage}:{copyImage?:string|null;catalogImage:string|null}){
 const [upload,setUpload]=useState('');
 const [failedCatalog,setFailedCatalog]=useState<string|null>(null);
 useEffect(()=>{
   let active=true;
   let objectUrl='';
   setUpload('');
   if(copyImage)void resolveCollectorMedia(copyImage).then(url=>{
     if(!active){if(url.startsWith('blob:'))URL.revokeObjectURL(url);return;}
     objectUrl=url;
     setUpload(url);
   }).catch(()=>{});
   return()=>{active=false;if(objectUrl.startsWith('blob:'))URL.revokeObjectURL(objectUrl);};
 },[copyImage]);
 const [broken,setBroken]=useState('');
 const image=upload&&broken!==upload?upload:catalogImage;
 return <figure className={s.cardVisual}>
   {image&&broken!==image&&image!==failedCatalog?<><img src={image} alt="" loading="lazy" onError={()=>{
     if(image===upload)setBroken(image);else setFailedCatalog(image);
   }}/><figcaption>{image===upload?'Your photo':'Catalog image'}</figcaption></>:
     <div className={s.cardPlaceholder}><Images size={30} aria-hidden="true"/><span>No image available</span></div>}
 </figure>;
}

export default function SetBuilder(){
 const db=getSupabase();
 const [builds,setBuilds]=useState<Build[]>([]);
 const [checklists,setChecklists]=useState<Choice[]>([]);
 const [collections,setCollections]=useState<Collection[]>([]);
 const [copies,setCopies]=useState<Copy[]>([]);
 const [checklistSlots,setSlots]=useState<Slot[]>([]);
 const [sources,setSources]=useState<SetMatchSource[]>(allSetMatchSources);
 const [matches,setMatches]=useState<Map<string,Slot>|null>(null);
 const [matchError,setMatchError]=useState('');
 const [searching,setSearching]=useState(false);
 const searchRequest=useRef(0);
 const slots=matches?checklistSlots.map(slot=>{
   const found=matches.get(slot.slot_id);
   return found?{...found,copies:slot.copies,own_candidates:slot.own_candidates}:slot;
 }):checklistSlots;
 const [selected,setSelected]=useState('');
 const [filter,setFilter]=useState('all');
 const [visible,setVisible]=useState(60);
 const [query,setQuery]=useState('');
 const [message,setMessage]=useState('');
 const [loading,setLoading]=useState(true);
 const [reading,setReading]=useState(false);
 const [busy,setBusy]=useState(false);
 const [revision,setRevision]=useState(0);
 const [plan,setPlan]=useState('trade');
 const current=builds.find(build=>build.collection_id===selected);
 const owned=slots.filter(slot=>slot.copies>0).length;
 const missing=slots.filter(slot=>slot.copies===0);
 const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const filtered=(filter==='all'?slots:filter==='owned'?slots.filter(slot=>slot.copies>0):missing)
   .filter(slot=>terms.every(term=>slot.label.toLowerCase().includes(term)||slot.catalog_options.some(item=>item.name.toLowerCase().includes(term))))
   .sort((a,b)=>Number(b.copies>0)-Number(a.copies>0)||a.slot_number-b.slot_number);
 const ownedPhotos=new Map(copies.filter(copy=>copy.catalog_id&&copy.image_url).map(copy=>[copy.catalog_id,copy.image_url]));
 const currencies=[...new Set(missing.flatMap(slot=>slot.offers.flatMap(offer=>offer.kind==='sale'&&offer.currency&&offer.amount!==null?[offer.currency]:[])))];
 const [chosenCurrency,setChosenCurrency]=useState('USD');
 const currency=currencies.includes(chosenCurrency)?chosenCurrency:currencies[0];
 const routes=missing.map(slot=>{
   const buy=slot.offers.find(offer=>offer.kind==='sale'&&offer.currency===currency&&offer.amount!==null);
   const trade=slot.trades>0;
   return {slot,buy,trade,method:trade&&(plan==='trade'||!buy)?'trade':buy?'buy':'missing'};
 });
 const trades=routes.filter(route=>route.method==='trade');
 const buys=routes.filter(route=>route.method==='buy'&&route.buy);
 const cash=buys.reduce((sum,route)=>sum+(Number(route.buy?.amount)||0),0);

 useEffect(()=>{
   let active=true;
   async function load(){
     const {data:{user}}=await db.auth.getUser();
     if(!active||!user){if(active)setLoading(false);return;}
     const [builder,checks,ownedCollections]=await Promise.all([
       db.rpc('ca_my_collection_builds'),db.rpc('ca_set_checklists'),db.from('collections').select('id,name').eq('owner_id',user.id).order('name'),
     ]);
     if(!active)return;
     const next:Build[]=builder.data??[];
     setBuilds(next);setChecklists(checks.data??[]);setCollections(ownedCollections.data??[]);
     const requested=new URLSearchParams(window.location.search).get('collection');
     setSelected(value=>{
       if(next.some(build=>build.collection_id===value))return value;
       return next.find(build=>build.collection_id===requested)?.collection_id??next[0]?.collection_id??'';
     });
     if(builder.error||checks.error||ownedCollections.error)setMessage('Could not load Set Builder. Verify migration 039 has been applied.');
     setLoading(false);
   }
   void load();
   return()=>{active=false;};
 },[db,revision]);

 useEffect(()=>{
   let active=true;
   setSlots([]);setCopies([]);
   if(!selected){setReading(false);return;}
   setReading(true);
   async function loadProgress(){
     const progress:Slot[]=[];
     const pageSize=500;
     for(let from=0;active;from+=pageSize){
       const result=await db.rpc('ca_collection_build_checklist',{p_collection:selected})
         .order('slot_number').range(from,from+pageSize-1);
       if(result.error)throw result.error;
       const page:Slot[]=result.data??[];
       progress.push(...page);
       if(page.length<pageSize)return progress;
     }
     return progress;
   }
   async function loadCopies(){
     const items:Copy[]=[];
     const pageSize=500;
     for(let from=0;active;from+=pageSize){
       const result=await db.from('collection_items').select('id,name,catalog_id,image_url').eq('collection_id',selected)
          .order('name').order('id').range(from,from+pageSize-1);
       if(result.error)throw result.error;
       items.push(...result.data);
       if(result.data.length<pageSize)return items;
     }
     return items;
   }
   void Promise.all([loadProgress(),loadCopies()]).then(([progress,items])=>{
     if(!active)return;
     setSlots(progress);setCopies(items);
   }).catch(()=>{if(active)setMessage('Could not load this checklist. Verify migration 041 has been applied.');})
     .finally(()=>{if(active)setReading(false);});
   return()=>{active=false;};
 },[db,selected,revision]);

 useEffect(()=>{
   ++searchRequest.current;
   setMatches(null);
   setMatchError('');
   setSearching(false);
 },[selected,revision]);

 async function findMatches(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   if(!selected||!sources.length||searching)return;
   const request=++searchRequest.current;
   setSearching(true);
   setMatchError('');
   try{
     const results=new Map<string,Slot>();
     for(let from=0;request===searchRequest.current;from+=500){
       const {data,error}=await db.rpc('ca_find_set_matches',{p_collection:selected,p_sources:sources})
         .order('slot_number').range(from,from+499);
       if(error)throw error;
       const page:Slot[]=data??[];
       for(const item of page)results.set(item.slot_id,item);
       if(page.length<500)break;
     }
     if(request!==searchRequest.current)return;
     if(sources.includes('marketplace')&&results.size){
       try{
         const {offers,incomplete}=await fetchDealerOffers(selected);
         for(const [id,listings] of Object.entries(offers)){
           const slot=results.get(id);
           if(slot)results.set(id,addDealerOffers(slot,listings));
         }
         if(incomplete&&request===searchRequest.current)setMatchError('Some dealer inventory could not be checked.');
       }catch{
         if(request===searchRequest.current)setMatchError('Dealer inventory could not be loaded.');
       }
     }
     if(request===searchRequest.current)setMatches(results);
   }catch{
     if(request===searchRequest.current)setMatchError('Could not find matches. Please try again.');
   }finally{
     if(request===searchRequest.current)setSearching(false);
   }
 }

 async function start(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const values=new FormData(event.currentTarget);
   setBusy(true);setMessage('');
   try{
     const {data,error}=await db.rpc('ca_start_collection_build',{p_checklist:values.get('checklist'),p_collection:values.get('collection')||null});
     if(error)throw error;
     setSelected(data);setRevision(value=>value+1);
   }catch(error){setMessage((error as {message?:string}).message??'Could not start this build.');}
   finally{setBusy(false);}
 }
 async function match(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const values=new FormData(event.currentTarget);
   setBusy(true);setMessage('');
   try{
     const {error}=await db.rpc('ca_link_owned_catalog',{p_item:values.get('item'),p_catalog:values.get('catalog')});
     if(error)throw error;
     setRevision(value=>value+1);
   }catch(error){setMessage((error as {message?:string}).message??'Could not link this item.');}
   finally{setBusy(false);}
 }

 return <main className={`${s.page} ${s.builderPage}`}>
   <header className={s.builderHeading}><div><Link href="/my-collection">← My Collection</Link><h1>Set Builder</h1></div><Link href="/catalog">Browse catalog</Link></header>
   {message&&<p role="status">{message}</p>}
   {loading&&<p role="status">Loading your builds…</p>}
   {current&&<section className={s.card}>
     <div className={s.buildHeading}>
       <div><p className={s.eyebrow}>Your active set</p><h2>{current.checklist_title}</h2></div>
       {builds.length>1&&<label>Switch collection<select value={selected} onChange={event=>{
         setSelected(event.target.value);setQuery('');setFilter('all');setVisible(60);
       }}>{builds.map(build=><option value={build.collection_id} key={build.collection_id}>{build.collection_name}</option>)}</select></label>}
     </div>
     {reading?<p role="status">Loading checklist…</p>:<>
       <div className={s.buildStats}>
         <div><strong>{owned} / {slots.length}</strong><span>Checklist items owned</span></div>
         <div><strong>{missing.length}</strong><span>Missing</span></div>
         <div><strong>{slots.reduce((sum,slot)=>sum+Math.max(0,slot.copies-1),0)}</strong><span>Duplicates</span></div>
       </div>
       {!!slots.length&&<progress value={owned} max={slots.length} aria-label="Checklist completion"/>}
       <form className={s.matchToolbar} onSubmit={findMatches}>
         <fieldset disabled={searching}>
           <legend>Search sources</legend>
           {setMatchSources.map(([id,label])=><label key={id}>
             <input type="checkbox" checked={sources.includes(id)} onChange={event=>{
               setSources(values=>event.target.checked?[...values,id]:values.filter(value=>value!==id));
               setMatches(null);setMatchError('');
             }}/>{label}
           </label>)}
         </fieldset>
         <button disabled={searching||!sources.length}>{searching?'Finding matches…':'Find missing cards'}</button>
       </form>
       {matches&&<p className={s.matchSummary} role="status"><strong>{missing.filter(slot=>slot.collectors+slot.trades+slot.sales+slot.auctions>0).length} of {missing.length} missing cards have matches</strong></p>}
       {matchError&&<p role="alert">{matchError}</p>}
       <div className={s.checklistToolbar}>
         <div className={s.actions}>{['all','owned','missing'].map(value=><button key={value} aria-pressed={filter===value}
           onClick={()=>{setFilter(value);setVisible(60);}}>{value[0].toUpperCase()+value.slice(1)}</button>)}</div>
         <label>Find a card<input type="search" value={query} placeholder="Player, team, or #68" onChange={event=>{setQuery(event.target.value);setVisible(60);}}/></label>
       </div>
       {!filtered.length&&<p>{query?'No checklist items match your search.':filter==='owned'?'No owned items are linked to this build yet.':'No checklist items in this view.'}</p>}
       <div className={`${s.grid} ${s.checklistGrid}`}>{filtered.slice(0,visible).map(slot=>
         <article key={slot.slot_id} className={s.checklistCard}>
           <Link className={s.matchImageLink} href={setCardHref(selected,slot.slot_id)} aria-label={`View matches for ${slot.label}`}><CardVisual catalogImage={slot.image_url} copyImage={slot.catalog_options.map(option=>ownedPhotos.get(option.id)).find(Boolean)}/></Link>
           <div className={s.checklistBody}>
             <span className={slot.copies?s.ownedBadge:s.missingBadge}>{slot.copies?`${slot.copies} owned`:'Missing'}</span>
             <h3><Link href={setCardHref(selected,slot.slot_id)}>{slot.label}</Link></h3>
             {matches&&<div className={s.matchCounts}>{[
               ['collections',slot.collectors,'collectors'],['trademats',slot.trades,'for trade'],
               ['marketplace',slot.sales,'for sale'],['auctions',slot.auctions,'auctions'],
             ].filter(([source])=>sources.includes(source as SetMatchSource)).map(([source,count,label])=>
               <Link key={source} href={setCardHref(selected,slot.slot_id)+'#'+source}>{count} {label}</Link>)}
             </div>}
           {slot.own_candidates.map(item=><div key={item.id} className={s.actions}>
             <span>{item.name} is in {item.collection}.</span>
             <button disabled={busy} onClick={async()=>{
               if(!window.confirm(`Move ${item.name} from ${item.collection} into this build?`))return;
               setBusy(true);setMessage('');
               try{
                 const {error}=await db.rpc('ca_move_copy_to_build',{p_collection:selected,p_item:item.id});
                 if(error)setMessage(error.message);else setRevision(value=>value+1);
               }finally{setBusy(false);}
             }}>Move to this collection</button>
           </div>)}
           {!!copies.length&&!!slot.catalog_options.length&&<details><summary>Link an owned item</summary>
             <form className={s.form} onSubmit={match}>
               <label>Owned copy<select name="item">{copies.map(copy=><option key={copy.id} value={copy.id}>{copy.name}{copy.catalog_id?' (linked)':''}</option>)}</select></label>
               <label>Catalog entry<select name="catalog">{slot.catalog_options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
               <button disabled={busy}>Confirm match</button>
             </form>
           </details>}
           {slot.dealer_trades.map(dealer=><p key={dealer.entry}>
             <Link href={`/pros/${encodeURIComponent(dealer.slug)}#exchange-${dealer.entry}`}>{dealer.name} Trademat</Link>
           </p>)}
           {slot.offers.length>0&&<ul>{slot.offers.map((offer,index)=><li key={index}><a href={offer.href}>
             {offer.kind==='auction'?'View auction':'View listing'}{offer.amount!==null&&offer.currency?` · ${price(Number(offer.amount),offer.currency)}`:''}
           </a></li>)}</ul>}
           </div>
         </article>)}</div>
       {filtered.length>visible&&<button onClick={()=>setVisible(value=>value+60)}>Show more checklist items</button>}
       {!!missing.length&&<section className={s.plan}>
         <h3>Completion options</h3>
         <div className={s.form}>
           <label>Priority<select value={plan} onChange={event=>setPlan(event.target.value)}><option value="trade">Trade first</option><option value="cash">Buy where priced</option></select></label>
           {currencies.length>1&&<label>Currency<select value={currency} onChange={event=>setChosenCurrency(event.target.value)}>
             {currencies.map(value=><option key={value}>{value}</option>)}
           </select></label>}
         </div>
         <p>{buys.length} priced purchases{currency&&buys.length>0?` · ${price(cash,currency)} listed subtotal`:''} · {trades.length} trade leads · {routes.filter(route=>route.method==='missing').length} without a priced purchase or trade lead.</p>
         <form className={s.form} onSubmit={async event=>{
           event.preventDefault();
           const method=new FormData(event.currentTarget).get('method');
           setBusy(true);setMessage('');
           try{
             const {data,error}=await db.rpc('ca_export_build_wants',{p_collection:selected,p_method:method});
             setMessage(error?error.message:`Saved ${data} to your Want List.`);
           }finally{setBusy(false);}
         }}>
           <label>Want List preference<select name="method"><option value="either">Buy or trade</option><option value="buy">Buy</option><option value="trade">Trade</option></select></label>
           <button disabled={busy}>Save missing items to Want List</button>
           <Link href="/my-collection/want-list">View Want Lists</Link>
         </form>
         <p>Shipping, taxes, auction bids, and the value of items traded are separate.</p>
         <ul>{routes.filter(route=>route.method!=='missing').map(({slot,buy,method})=><li key={slot.slot_id}>{slot.label} · {
           method==='trade'?(slot.reciprocal?
             <Link href={'/tradespace?'+new URLSearchParams({catalog:slot.reciprocal.catalog,give:slot.reciprocal.give,receive:slot.reciprocal.receive})}>
               Review possible trade with @{slot.reciprocal.other} for {slot.reciprocal.give_name}
             </Link>:slot.trade_catalog_id?<Link href={`/tradespace?catalog=${slot.trade_catalog_id}`}>Find trade options</Link>:
             slot.dealer_trades[0]?<Link href={`/pros/${encodeURIComponent(slot.dealer_trades[0].slug)}#exchange-${slot.dealer_trades[0].entry}`}>Trade with {slot.dealer_trades[0].name}</Link>:
             <Link href={setCardHref(selected,slot.slot_id)+'#trademats'}>View trade matches</Link>):buy&&<a href={buy.href}>Buy for {price(Number(buy.amount),buy.currency!)}</a>
         }</li>)}</ul>
       </section>}
     </>}
   </section>}
   {!loading&&<details className={s.card} open={!current}>
     <summary>Start a collection build</summary>
     {checklists.length?<form className={s.form} onSubmit={start}>
       <label>Checklist<select name="checklist" required>{checklists.map(item=><option key={item.id} value={item.id}>{item.title} · {item.category}</option>)}</select></label>
       <label>Collection<select name="collection"><option value="">Create a new collection</option>
         {collections.filter(collection=>!builds.some(build=>build.collection_id===collection.id)).map(collection=><option key={collection.id} value={collection.id}>{collection.name}</option>)}
       </select></label>
       <button disabled={busy}>Start build</button>
     </form>:<p>Published checklists will appear here.</p>}
   </details>}
 </main>;
}
