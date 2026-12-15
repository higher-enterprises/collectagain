"use client";

import { Info } from "lucide-react";
import Link from 'next/link';
import { type ReactNode } from 'react';
import { Tag, ArrowLeftRight, Store, UsersRound, Gavel, MapPin, Newspaper, Search, ShoppingCart, Layers } from 'lucide-react';
import { useFilters } from '@/components/section-shell';
import type { MarketplaceProduct } from '@/lib/shopify/types';
import s from './home-redesign.module.css';
import HomeHero from './home-hero';
import EraCarousel from './era-carousel';
const actions = [
  ['Community','Connect with fellow collectors','and grow your network.','/community',UsersRound,'community'],
  ['Tradespace','Find, offer, and complete','trades with fellow collectors.','/tradespace',ArrowLeftRight,'tradespace'],
  ['Marketplace','Buy from sellers and','dealers nationwide.','/marketplace',Store,'marketplace'],
  ['Auctions','Bid on unique collectibles','and rare finds.','/auctions',Gavel,'auctions'],
  ['Pros','Discover collectible shops,','dealers, and industry experts.','/pros',MapPin,'pros'],
  ['Newsroom','Stay informed with the latest','collectibles news and insights.','/newsroom',Newspaper,'newsroom'],
] as const;
const cycle = [['Discover',Search],['Buy',ShoppingCart],['Sell',Tag],['Trade',ArrowLeftRight],['Collect',Layers]] as const;

export default function HomeRedesign({inventory,failed,latestNews,shopProducts, homeAuctions}:{inventory:MarketplaceProduct[];failed:boolean;latestNews:ReactNode;homeAuctions:ReactNode;shopProducts:MarketplaceProduct[]}) {
 const {query,reset}=useFilters();
 const term=query.trim().toLowerCase();
 const products=inventory.filter(p=>p.available && (!term || [p.searchText,p.name,p.category,p.seller].join(' ').toLowerCase().includes(term)));
 return <div className={s.home}>
 {!term && <><HomeHero/>
 <div className={s.actions}>{actions.map(([title,line1,line2,href,Icon,image])=><Link key={title} href={href} className={s.actionCard}><img className={s.actionImage} src={`/images/home/navigation/${image}.webp`} alt="" width={572} height={428}/><div className={s.actionOverlay}><span className={s.actionIcon}><Icon size={32} strokeWidth={1.7} aria-hidden="true"/></span><strong>{title}</strong><small>{line1}<br/>{line2}</small></div></Link>)}</div></>}
 {!term && shopProducts.length > 0 && <section className={s.section} aria-label="Shop Collect Again"><div className={s.products}>{shopProducts.slice(0,12).map(p=><article key={p.id}><Link href={`/marketplace/${encodeURIComponent(p.handle!)}`}><div className={s.photo}>{p.image?<img src={p.image} alt={p.name} loading="lazy"/>:<span>No image available</span>}</div><h3>{p.name}</h3><strong>{new Intl.NumberFormat('en-US',{style:'currency',currency:p.currency}).format(p.price)}</strong></Link></article>)}</div></section>}
 {!term && (<section id="about-collect-again" className={s.about}><h2>
  <Info aria-hidden="true" />
  <span>What is Collect Again?</span>
</h2><p><b>Collect Again is a collectibles marketplace and community for collectors, dealers, and enthusiasts.</b> Discover, buy, sell, and trade a wide range of collectibles — from sports cards and comics to coins, toys, memorabilia, and more — all in one place.</p><div className={s.cycle} role="img" aria-label="Discover, buy, sell, trade, collect, and repeat"><div className={s.cycleLoop}><svg className={s.cycleOutline} viewBox="0 0 500 120" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path vectorEffect="non-scaling-stroke" d="M34 112 H24 Q8 112 8 96 V24 Q8 8 24 8 H454 M446 1 L454 8 L446 15"/><path vectorEffect="non-scaling-stroke" d="M466 8 H476 Q492 8 492 24 V96 Q492 112 476 112 H46 M54 105 L46 112 L54 119"/></g></svg><div className={s.cycleSteps}>{cycle.map(([label,Icon])=><div key={label} className={s.cycleStep}><Icon size={30} strokeWidth={1.6} aria-hidden="true"/><span>{label}</span></div>)}</div></div></div></section>)}
 
 {term && <section id="home-results" className={s.section}><div className={s.heading}><h2>{term?'Search results':'Featured Collectibles'}</h2>{term?<button onClick={()=>{reset()}}>Clear filters</button>:<Link href="/marketplace">View More →</Link>}</div><div className={s.products}>{(term?products:products.slice(0,6)).map(p=><article key={p.id}><Link href={p.href??(p.handle?'/marketplace/'+encodeURIComponent(p.handle):'/marketplace')}><div className={s.photo}>{p.image?<img src={p.image} alt={p.name} loading="lazy"/>:<span>No image available</span>}</div><h3>{p.name}</h3></Link><strong>{new Intl.NumberFormat('en-US',{style:'currency',currency:p.currency}).format(p.price)}</strong>{p.seller&&<small>{p.seller}</small>}</article>)}</div>{!products.length&&<p>{failed?'Marketplace inventory is temporarily unavailable.':term?'No matching collectibles.':'No collectibles currently listed.'}</p>}</section>}
 {!term && <>{homeAuctions}
   {latestNews}{/* <EraCarousel/> */}</>}

 
 </div>;
}
