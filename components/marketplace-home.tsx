'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { marketplaceProductUrl } from '@/lib/shopify/product-url';
import { Search, PanelLeftClose, PanelLeftOpen, LayoutGrid, Bot, Contact, Layers, BookOpen, Coins, Stamp, Trophy, Hourglass, Gamepad2, Disc3, Clapperboard, Library, Palette, Footprints, Package, Heart } from 'lucide-react';
import { categories } from '@/lib/catalog';
import type { MarketplaceProduct } from '@/lib/shopify/types';
import s from './marketplace-home.module.css';
const icons = [Bot, Contact, Layers, BookOpen, Coins, Stamp, Trophy, Hourglass, Gamepad2, Disc3, Clapperboard, Library, Palette, Footprints, Package];
import { getSupabase } from '@/lib/supabase';
const fields: Record<string,string[]> = {
    'Sports Cards':['sport','player','team','year','brand','set','grading_company','grade'],
    'Trading Cards':['game','set','rarity','card_number','condition'],
    'Comics':['publisher','series','issue','character','year','grade'],
    'Coins & Currency':['country','denomination','mint','year','grade'],
    'Video Games':['platform','publisher','genre','year','condition'],
    'Toys & Figures':['manufacturer','franchise','character','series','scale'],
    'Vinyl & Music':['artist','label','genre','format','edition'],
    'Stamps':['country','denomination','year','catalog_number'],
};
type Card = MarketplaceProduct;
const value = (p:Card,k:string) => k==='year' ? String(p.year??'') : k==='subcategory' ? p.subcategory??'' : p.metadata?.[k]??'';
export default function MarketplaceHome({inventory,failed,initialEra=null}:{inventory:Card[];failed:boolean;initialEra?:number|null}) {
    const [query,setQuery]=useState(''),[category,setCategory]=useState('All'),[filters,setFilters]=useState<Record<string,string>>({}),[group,setGroup]=useState(''),[collapsed,setCollapsed]=useState(false),[saved,setSaved]=useState<string[]>([]),[interests,setInterests]=useState<string[]>([]),[decade,setDecade]=useState(initialEra);
    useEffect(()=>{void (async()=>{try{const db=getSupabase();const {data:{user}}=await db.auth.getUser();if(!user)return;const {data:pref}=await db.from('ca_marketplace_preferences').select('recommendations').eq('user_id',user.id).maybeSingle();if(!pref?.recommendations)return;const {data:profile}=await db.from('profiles').select('interests').eq('id',user.id).single();const {data:collections}=await db.from('collections').select('id').eq('owner_id',user.id);const ids=(collections??[]).map(c=>c.id);const items=ids.length?await db.from('collection_items').select('category,manufacturer').in('collection_id',ids).limit(500):null;setInterests([...new Set<string>([...(profile?.interests??[]),...(items?.data??[]).flatMap(i=>[i.category,i.manufacturer]).filter((x):x is string=>!!x)])]);}catch{}})();},[]);
    const base=inventory.filter(p=>(category==='All'||p.category===category)&&(decade===null||p.decade===decade));
    const keys=category==='All'?['year','condition']:['subcategory',...(fields[category]??['brand','manufacturer','year','condition'])];
    const filtered=base.filter(p=>p.searchText.toLowerCase().includes(query.trim().toLowerCase())&&Object.entries(filters).every(([k,v])=>!v||value(p,k)===v));
    const groupKey=(p:Card)=>category==='All'?p.category:p.subcategory||'Other '+category;
    const groups=Array.from(new Set(filtered.map(groupKey)));
    const recommended=filtered.map(p=>({p,score:interests.filter(i=>i.trim()&&p.searchText.toLowerCase().includes(i.toLowerCase())).length})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,12).map(x=>x.p);
    function selectCategory(c:string){setCategory(c);setFilters({});setGroup('');setDecade(null);}
    function reset(){setQuery('');setFilters({});setGroup('');setDecade(null);}
    function card(p:Card) {
        const photo = <div className={s.photo}>{p.image?<img src={p.image} alt={p.name}/>:<span>No image available</span>}</div>;
        return <article className={s.card} key={p.id}>
            {p.handle?<Link href={marketplaceProductUrl(p)}>{photo}</Link>:photo}
            {<button className={s.heart} aria-label={'Save '+p.name} aria-pressed={saved.includes(p.id)} onClick={()=>setSaved(v=>v.includes(p.id)?v.filter(x=>x!==p.id):[...v,p.id])}><Heart size={18} fill={saved.includes(p.id)?'currentColor':'none'}/></button>}
            <div className={s.details}><h3>{p.handle?<Link href={marketplaceProductUrl(p)}>{p.name}</Link>:p.name}</h3><p>{[p.category,p.subcategory,p.year].filter(Boolean).join(' · ')}</p>{p.seller&&<small>Sold by {p.sellerHref?<Link href={p.sellerHref}>{p.seller}</Link>:p.seller}</small>}<strong>{new Intl.NumberFormat('en-US',{style:'currency',currency:p.currency}).format(p.price)}</strong>{p.available===false&&<small>Sold out</small>}</div>
        </article>;
    }
    function row(title:string,items:Card[],key:string){return <section className={s.section} key={key}><div className={s.heading}><h2>{title}</h2><button onClick={()=>setGroup(key)}>See all →</button></div><div className={s.productRail}>{items.slice(0,12).map(card)}</div></section>;}
    const banner=<section className={s.ad}><div><h2>{category==='All'?'Consign your collectibles':`Consign your ${category.toLowerCase()}`}</h2><p>Let Collect Again help you find the next home for your collection.</p><Link className={s.cta} href={'/my-collection?consign=1&category='+encodeURIComponent(category)}>Explore consignment →</Link></div></section>;
    return <main className={s.home}>
        <aside className={s.sidebar} data-collapsed={collapsed}><button className={s.sidebarToggle} onClick={()=>setCollapsed(v=>!v)} aria-label={collapsed?'Expand categories':'Collapse categories'} aria-expanded={!collapsed}>{collapsed?<PanelLeftOpen size={20}/>:<PanelLeftClose size={20}/>} {!collapsed&&<b>Categories</b>}</button>{['All',...categories].map((c,i)=>{const Icon=i===0?LayoutGrid:icons[i-1]??Package;return <button key={c} title={c} aria-label={c} aria-pressed={category===c} onClick={()=>selectCategory(c)}><Icon size={21} strokeWidth={1.75}/>{!collapsed&&<span>{c}</span>}</button>;})}</aside>
        <div className={s.content}>
            <div className={s.toolbar}>{keys.map(k=>{const options=Array.from(new Set(base.map(p=>value(p,k)).filter(Boolean))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));return options.length?<select key={k} aria-label={k.replaceAll('_',' ')} value={filters[k]??''} onChange={e=>{setFilters(v=>({...v,[k]:e.target.value}));setGroup('');}}><option value="">{k.replaceAll('_',' ').replace(/^./,x=>x.toUpperCase())}</option>{options.map(v=><option key={v}>{v}</option>)}</select>:null;})}<div className={s.search}><Search size={20}/><input aria-label="Search merchandise" placeholder="Search merchandise..." value={query} onChange={e=>{setQuery(e.target.value);setGroup('');}}/></div></div>
            <div className={s.heading}><h2>{category==='All'?'Marketplace':category}{decade!==null?` · ${decade}s`:''}</h2>{(query||group||decade!==null||Object.values(filters).some(Boolean))&&<button onClick={reset}>Clear filters</button>}</div>
            {failed?<p>Marketplace inventory is temporarily unavailable.</p>:!filtered.length?<p>No matching collectibles.</p>:null}
            {group||query.trim()?<section className={s.section}><div className={s.heading}><h2>{group==='recommended'?'Recommended for you':group||'Search results'}</h2>{group&&<button onClick={()=>setGroup('')}>Back to categories</button>}</div><div className={s.grid}>{(group==='recommended'?recommended:group?filtered.filter(p=>groupKey(p)===group):filtered).map(card)}</div>{banner}</section>:<>{recommended.length>0&&row('Recommended for you',recommended,'recommended')}{groups.map((g,i)=><div key={g}>{row(g,filtered.filter(p=>groupKey(p)===g),g)}{i===Math.ceil(groups.length/2)-1&&banner}</div>)}{!groups.length&&banner}</>}
        </div>
    </main>;
}
