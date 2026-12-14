'use client';
import Link from 'next/link';
import {useState} from 'react';
import {Store} from 'lucide-react';
import {directoryImage,listingCategories,locationTypeLabels,type Listing} from '@/lib/directory';
import type {ProProduct} from '@/lib/shopify/pro-items';
import DealerAuctionCards from './dealer-auction-cards';
import type {Auction} from '@/lib/auctions/types';
import {dealerAuctionsUrl,dealerStoreUrl,exchangeIntent,type ExchangeEntry,type ProEbaySettings} from '@/lib/pro-commerce';
import {capabilityLabels} from '@/lib/pros';
import {Media} from './collector-account';
import ProContact,{type ExchangeTarget} from './pro-contact';
import ProFeedback from './pro-feedback';
import s from './pros.module.css';

type ProEvent={id:string;title:string;description:string|null;starts_at:string};
export default function ProProfile({listing:l,events,products,commerce,auctions,shopConnected}:{listing:Listing;events:ProEvent[];products:ProProduct[];commerce:{ebay:ProEbaySettings|null;entries:ExchangeEntry[]};auctions:Auction[]|null;shopConnected:boolean}){
 const categories=listingCategories(l);
 const cover=l.header_image_url||directoryImage(l);
 const logo=!l.header_image_url&&cover.startsWith('/images/pros/logos/');
 const [summary,S]=useState('');
 const [offer,setOffer]=useState<ExchangeTarget|null>(null);
 const [offerVersion,setOfferVersion]=useState(0);
 const wants=commerce.entries.filter(entry=>entry.kind==='want');
 const mats=commerce.entries.filter(entry=>entry.kind==='mat');
 const store=dealerStoreUrl(l.slug);
 function startOffer(entry:ExchangeEntry){
   setOffer(entry.kind==='want'?{want:entry}:{mat:entry});
   setOfferVersion(value=>value+1);
 }
 const photos=l.directory_photos?.slice().sort((a,b)=>a.position-b.position)??[];
 const location=l.directory_locations?.[0];
 const hours=Object.entries(location?.hours??{}).filter((entry):entry is [string,string]=>typeof entry[1]==='string');
 const showVisit=Boolean(location?.address||hours.length||events.length||l.visit_mode);
 return <main className={s.page}>
   <Link href="/pros/search" className={s.back}>← Back to Pros</Link>
   <img src={cover} className={s.cover} alt={logo?l.name+' logo':''}
     style={logo?{objectFit:'contain',background:'#f5eee4',padding:16}:undefined}/>
   <header className={s.identity}>
     {l.logo_url?<img src={l.logo_url} alt={`${l.name} logo`} style={{width:64,height:64,objectFit:"contain"}}/>:<Store size={35} className={s.icon}/>}
     <div>
       <h1>{l.name}</h1>
       <p className={s.muted}>{[categories.join(' · '),[l.city,l.region].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
       {l.location_type&&<p>{locationTypeLabels[l.location_type]}{l.visit_mode==='appointment_only'&&' · By appointment only'}</p>}
       {summary&&<a href="#feedback">{summary}</a>}
       {!!l.capabilities?.length&&<div className={s.tags}>{l.capabilities.map(c=><span key={c}>{capabilityLabels[c]}</span>)}</div>}
     </div>
   </header>
   <nav className={s.tabs} aria-label="Business profile sections">
     <a href="#overview">Overview</a>
     {!!l.buying_now&&<a href="#buying">Buying now</a>}
     {!!photos.length&&<a href="#photos">Photos</a>}
     {showVisit&&<a href="#visit">Visit & events</a>}
     {(shopConnected||!!products.length)&&<a href="#shop">Shop</a>}
     {commerce.ebay?.seller_username&&<a href="#auctions">Auctions</a>}
     {!!mats.length&&<a href="#trademats">Trademats</a>}
     {!!wants.length&&<a href="#want-list">Want List</a>}
     <a href="#feedback">Feedback</a>
   </nav>
   <div className={s.layout}>
     <div className={s.stack}>
       <section className={s.panel} id="overview">
         <h2>About this business</h2>
         {l.description&&<p className={s.preserve}>{l.description}</p>}
         <h3>Collectible specialties</h3>
         <div className={s.tags}>{[...new Set([...categories,...l.specialties])].map(value=><span key={value}>{value}</span>)}</div>
         {!!l.services.length&&<><h3>Services</h3><p>{l.services.join(' · ')}</p></>}
         {l.business_policies&&<><h3>How they do business</h3><p className={s.preserve}>{l.business_policies}</p></>}
       </section>
       {l.buying_now&&<section className={s.panel} id="buying">
         <h2>What they’re buying now</h2><p className={s.preserve}>{l.buying_now}</p>
         {l.buying_updated_at&&<p className={s.muted}>Updated {new Date(l.buying_updated_at).toLocaleDateString()}</p>}
       </section>}
       {!!photos.length&&<section className={s.panel} id="photos"><h2>Business photos</h2>
         <div className={s.gallery}>{photos.map((photo,i)=><img key={`${photo.url}-${i}`} src={photo.url} alt={`${l.name} photo ${i+1}`} loading="lazy"/>)}</div>
       </section>}
       {(shopConnected||!!products.length)&&<section className={s.panel} id="shop">
         <h2>Shop {l.name}</h2>
         {shopConnected&&<Link className={s.secondary} href={store}>View all products</Link>}
         <div className={s.gallery}>{products.map(product=><Link className={s.item} key={product.handle} href={product.href??`/marketplace/${product.handle}`}>
           {product.featuredImage&&<img src={product.featuredImage.url} alt="" loading="lazy"/>}
           {product.title}
         </Link>)}</div>
       </section>}
       {commerce.ebay?.seller_username&&<section className={s.panel} id="auctions">
         <h2>Auctions</h2>
         <Link className={s.secondary} href={dealerAuctionsUrl(l.slug)}>View all auctions</Link>
         {auctions===null?<p>Auctions are temporarily unavailable.</p>:auctions.length
           ?<DealerAuctionCards items={auctions} slug={l.slug}/>:<p>No active auctions.</p>}
       </section>}
       {([[mats,'trademats','Trademats'],[wants,'want-list','Want List']] as const).map(([entries,id,title])=>!!entries.length&&
         <section className={s.panel} id={id} key={id}>
           <h2>{title}</h2>
           <div className={s.exchangeList}>{entries.map(entry=><article key={entry.id} id={`exchange-${entry.id}`}>
             {entry.catalog_id&&<div className={s.exchangeImage}><Media path={null} catalogId={entry.catalog_id}/></div>}
             <h3>{entry.title}</h3>
             <p>{exchangeIntent[entry.intent]} · Quantity {entry.quantity}</p>
             {entry.details&&<p className={s.preserve}>{entry.details}</p>}
             <a className={s.secondary} href="#contact" onClick={()=>startOffer(entry)}>
               {entry.kind==='want'?'Offer from My Collection':'Propose a trade'}
             </a>
           </article>)}</div>
         </section>)}
       {showVisit&&<section className={s.panel} id="visit">
         <h2>Visit & events</h2>
         {!!l.directory_locations?.length&&l.directory_locations.map((place,i)=><p key={i}>
           {[place.address,place.city,place.region,place.postal_code].filter(Boolean).join(', ')}
         </p>)}
         {l.visit_mode==='appointment_only'&&<p>By appointment only</p>}
         {l.visit_mode==='posted_hours'&&l.public_hours&&<p className={s.preserve}>{l.public_hours}</p>}
         {!l.visit_mode&&!!hours.length&&<dl>{hours.map(([day,time])=><div key={day} className={s.row}><dt>{day}</dt><dd>{time}</dd></div>)}</dl>}
         {events.map(event=><article className={s.review} key={event.id}>
           <h3>{event.title}</h3><time dateTime={event.starts_at}>{new Date(event.starts_at).toLocaleString()}</time>
           {event.description&&<p>{event.description}</p>}
         </article>)}
       </section>}
       <ProFeedback listingId={l.id} onSummary={S}/>
     </div>
     <aside className={s.aside}><ProContact key={offerVersion} listing={l} exchange={offer} mats={mats} ebayStoreUrl={commerce.ebay?.store_url}/></aside>
   </div>
 </main>;
}
