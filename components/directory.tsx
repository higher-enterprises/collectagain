'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import DirectoryMap from './directory-map';
import {MapPin, Search, ChevronDown} from 'lucide-react';
import {groups,locationTypeLabels,type LocationType,physicalCategories,legacyCategoryFilter,isLegacyCombinedCategory,listingCategories,listingCategoryKeywords,listingMatchesCategory,searchUrl,slugify,directoryImage,type Listing} from '@/lib/directory';
import {directoryStates,getBrowserPosition,initialDirectoryLocation,lookupDirectoryLocation,matchesDirectoryLocation} from '@/lib/directory-location';
import s from './directory.module.css';
import {capabilityLabels,type Capability} from '@/lib/pros';
export function DirectoryMenu(){const [open,setOpen]=useState(false);return <div className={s.menuWrap} onMouseEnter={()=>setOpen(true)} onMouseLeave={()=>setOpen(false)} onKeyDown={e=>{if(e.key==='Escape')setOpen(false)}}><button className={s.menuButton} aria-expanded={open} aria-label="Pros categories" onClick={()=>setOpen(!open)}><ChevronDown size={14}/></button>{open&&<div className={s.mega}>{groups.map(g=><div key={g.name}><small>{g.name}</small>{g.items.map(x=><Link onClick={()=>setOpen(false)} key={x} href={searchUrl(x)}>{x}</Link>)}</div>)}<Link onClick={()=>setOpen(false)} href="/pros/search">Browse all listings →</Link></div>}</div>}
function Card({listing:l}:{listing:Listing}){return <Link className={s.card} href={'/pros/'+l.slug}><img src={directoryImage(l)} alt=""/><div><h3>{l.name}</h3><p>{[...listingCategories(l),l.location_type&&locationTypeLabels[l.location_type],...l.specialties].filter(Boolean).join(' · ')}</p><p><MapPin size={14}/> {l.online_only?'Online':`${l.city}, ${l.region}`}</p><strong>View business →</strong></div></Link>}
export function DirectoryHome(){
 const [zip,setZip]=useState('');
 const edited=useRef(false);
 const token=process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
 useEffect(()=>{
   if(!token||!window.isSecureContext||!navigator.geolocation)return;
   const request=new AbortController();
   const timer=window.setTimeout(async()=>{
     try{
       const position=await getBrowserPosition();
       if(request.signal.aborted||edited.current)return;
       const location=await lookupDirectoryLocation(position.coords,token,request.signal,'postcode');
       if(!request.signal.aborted&&!edited.current&&location.zip)setZip(location.zip);
     }catch{
       // The ZIP field stays available when the browser cannot determine a location.
     }
   },0);
   return ()=>{window.clearTimeout(timer);request.abort();};
 },[token]);
 const hasZip=/^\d{5}$/.test(zip);

 return <div className={`${s.root} ${s.home}`}>
   <section className={s.prosCompactHero} aria-labelledby="pros-heading">
     <div className={s.prosCompactCopy}>
       <span className={s.prosCompactEyebrow}>PROS</span>
       <h1 id="pros-heading">Discover your world of collecting.</h1>
     <p>Find stores, dealers, services, events and collecting destinations.</p>
     <form action="/pros/search" className={`${s.form} ${s.zipForm}`}>
       <input name="q" aria-label="Search professionals" placeholder="What are you looking for?"/>
       <input name="location" aria-label="ZIP code" placeholder="ZIP code" inputMode="numeric"
         autoComplete="postal-code" pattern="[0-9]{5}" maxLength={5} value={zip}
         onChange={event=>{edited.current=true;setZip(event.target.value.replace(/\D/g,''));}}/>
       <button aria-label="Search"><Search/></button>
     </form>
   
     </div>
     <div className={s.prosCompactArt} aria-hidden="true">
       <div className={s.prosCompactOrbit} />
       <div className={s.prosCompactTile}>
         <MapPin strokeWidth={1.7} />
       </div>
       <div className={s.prosCompactSmallTile}>
         <MapPin strokeWidth={1.7} />
       </div>
     </div>
   </section>
   <div className={s.content}>
     
     {groups.map(group=><section key={group.name} className={s.categoryGroup} aria-label={group.name}>
       {group.name !== "Shop, Sell, & Trade" && <h3>{group.name}</h3>}
       <div className={`${s.tiles} ${s.categoryTiles}`}>
         {group.items.map(category=><Link key={category}
           href={searchUrl(category)+(hasZip?`?location=${zip}`:'')}>
           <img src={`/images/pros/categories/${slugify(category)}.svg`} width={120} height={80} alt="" loading="lazy"/>
           <b>{category}</b>
         </Link>)}
       </div>
     </section>)}
   </div>
 </div>;
}
type DirectorySearchParams = {q?:string;location?:string;city?:string;state?:string;category?:string};

export function DirectorySearch({listings,initial}:{listings:Listing[];initial:DirectorySearchParams}) {
 const router = useRouter();
 const [q,Q] = useState(initial.q ?? '');
 const [location,setLocation] = useState(() => ({...initialDirectoryLocation(initial),detectedCity:false}));
 const [cat,C] = useState(legacyCategoryFilter(initial.category ?? ''));
 const [locationType,LT]=useState<LocationType|''>('');
 const [mode,M] = useState('map');
 const [capability,setCapability] = useState<Capability|''>('');
 const [selected,S] = useState('');
 const [locating,setLocating] = useState(false);
 const [mapCity,setMapCity] = useState('');
 const [locationMessage,setLocationMessage] = useState('');
 const locationRequest = useRef<AbortController | null>(null);
 const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

 const detectLocation = useCallback(async (manual: boolean) => {
   if (!window.isSecureContext || !navigator.geolocation) {
     if (manual) setLocationMessage('Location access requires HTTPS or localhost.');
     return;
   }
   if (!token) {
     if (manual) setLocationMessage('Location lookup is unavailable. Choose a city or state.');
     return;
   }
   locationRequest.current?.abort();
   const request = new AbortController();
   locationRequest.current = request;
   setLocationMessage('');
   setLocating(true);
   try {
     const position = await getBrowserPosition();
     if (request.signal.aborted) return;
     const detected = await lookupDirectoryLocation(position.coords,token,request.signal);
     if (request.signal.aborted) return;
     if (!detected.state) {
       if (manual) setLocationMessage('Choose a city or state to filter results.');
       return;
     }
     const hasLocalResults = detected.city && listings.some(listing => !listing.is_demo
       && matchesDirectoryLocation(listing,detected.city,detected.state,true));
     setMapCity(detected.city);
     setLocation({city:hasLocalResults ? detected.city : '', state:detected.state, detectedCity:Boolean(hasLocalResults)});
     S('');
   } catch {
     if (manual && !request.signal.aborted) setLocationMessage('Could not detect your location. Choose a city or state.');
   } finally {
     if (locationRequest.current === request) {
       locationRequest.current = null;
       setLocating(false);
     }
   }
 },[listings,token]);

 const explicitLocation = initial.location !== undefined || initial.city !== undefined || initial.state !== undefined;
 useEffect(() => {
   // Defer the browser prompt until the page has mounted.
   const timer = !explicitLocation ? window.setTimeout(() => void detectLocation(false),0) : undefined;
   return () => {
     if (timer !== undefined) window.clearTimeout(timer);
     const request = locationRequest.current;
     locationRequest.current = null;
     request?.abort();
   };
 },[detectLocation,explicitLocation]);

 const updateLocation = (next: Partial<typeof location>) => {
   setMapCity('');
   locationRequest.current?.abort();
   locationRequest.current = null;
   setLocating(false);
   setLocationMessage('');
   setLocation(current => ({
     ...current,
     ...next,
     city: next.city ?? (current.detectedCity ? '' : current.city),
     detectedCity:false,
   }));
   S('');
 };
 const {city,state,detectedCity} = location;
 const rows = useMemo(() => {
   const keyword = q.trim().toLowerCase();
   return listings.filter(l => !l.is_demo && (!locationType||l.location_type===locationType) && listingMatchesCategory(l,cat) && (!capability || l.capabilities?.includes(capability))
     && [l.name,l.category,...listingCategoryKeywords(l),l.description,...l.specialties,...l.services].join(' ').toLowerCase().includes(keyword)
     && matchesDirectoryLocation(l,city,state,detectedCity));
 },[listings,cat,q,city,state,detectedCity,capability,locationType]);
 const selectPin = (slug:string) => {
   S(slug);
   document.getElementById(`directory-${slug}`)?.scrollIntoView({block:'nearest',behavior:'smooth'});
 };

 return <div className={`${s.root} ${s.searchPage}`}>
   <div className={s.filters}>
     <input aria-label="Keyword" placeholder="Search businesses" value={q} onChange={e=>{Q(e.target.value);S('');}}/>
     <input aria-label="City" placeholder="City or ZIP code" value={city} onChange={e=>updateLocation({city:e.target.value})}/>
     <select aria-label="State" value={state} onChange={e=>updateLocation({state:e.target.value})}>
       <option value="">All states</option>
       {directoryStates.map(([value,name])=><option key={value} value={value}>{name}</option>)}
     </select>
     <select aria-label="Category" value={cat} onChange={e=>{
       const next=e.target.value;
       C(next);S('');
       const params=new URLSearchParams();
       if(q.trim())params.set('q',q.trim());
       if(city.trim())params.set('location',city.trim());
       if(state)params.set('state',state);
       router.push((next?searchUrl(next):'/pros/search')+(params.size?'?'+params.toString():''));
     }}>
       <option value="">All categories</option>
       {isLegacyCombinedCategory(cat)&&<option value={cat}>Coin Dealers and Stamp Dealers</option>}
       {physicalCategories.map(x=><option key={x}>{x}</option>)}
     </select>
     <select aria-label="Business capability" value={capability} onChange={e=>{setCapability(e.target.value as Capability|'');S('');}}>
       <option value="">All capabilities</option>
       {Object.entries(capabilityLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </select>
     <select aria-label="Location type" value={locationType} onChange={e=>{LT(e.target.value as LocationType|'');S('');}}>
       <option value="">All location types</option>
       {Object.entries(locationTypeLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </select>
     <select aria-label="View" value={mode} onChange={e=>M(e.target.value)}>
       <option value="map">Map</option><option value="grid">Grid</option><option value="list">List</option>
     </select>
     <button type="button" className={s.useLocation} onClick={()=>{
       const params=new URLSearchParams();
       if(q.trim())params.set('q',q.trim());
       if(city.trim())params.set('location',city.trim());
       if(state)params.set('state',state);
       router.push((cat?searchUrl(cat):'/pros/search')+(params.size?'?'+params.toString():''));
     }}>Search</button>
     {locationMessage && <p className={s.locationMessage} role="status">{locationMessage}</p>}
   </div>
   <div className={mode==='map'?s.split:s.content}>
     {mode==='map' && <div className={s.map}><DirectoryMap rows={rows} selected={selected} onSelect={selectPin} city={mapCity || city} state={state}/></div>}
     <div className={s.results}>
       <h2>{cat || 'Collecting destinations'} {(city || state) && `in ${[city.trim(),state].filter(Boolean).join(', ')}`}</h2>
       <p>{rows.length} {rows.length === 1 ? 'result' : 'results'}</p>
       <div className={mode==='list'?s.list:s.cards}>
         {rows.map(l=><div key={l.slug} id={`directory-${l.slug}`} className={selected===l.slug?s.selectedCard:undefined}>
           <Card listing={l}/>
           {mode==='map' && l.latitude!=null && l.longitude!=null && <button className={s.locate} onClick={()=>S(l.slug)}>Show on map</button>}
         </div>)}
       </div>
       {!rows.length && <p>No matching listings.</p>}
     </div>
   </div>
 </div>;
}

