'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { Search, ChevronLeft, ChevronRight, Bot, Contact, Layers, BookOpen, Coins, Stamp, Trophy, Hourglass, Gamepad2, Disc3, Clapperboard, Library, Palette, Footprints, Package, Heart } from 'lucide-react';
import { categories } from '@/lib/catalog';
import type { MarketplaceProduct } from '@/lib/shopify/types';
import s from './marketplace-home.module.css';
const icons = [Bot, Contact, Layers, BookOpen, Coins, Stamp, Trophy, Hourglass, Gamepad2, Disc3, Clapperboard, Library, Palette, Footprints, Package];
const assets = '/images/marketplace-home/';
const examples = [
    ['boba','Star Wars Boba Fett','Vintage action figure',225],
    ['gameboy','Nintendo Game Boy','Original handheld console',189],
    ['coin','Walking Liberty Half Dollar','Historic American coin',625],
    ['mantle','1952 Topps Mickey Mantle','Classic baseball card',7500],
    ['comic','Amazing Spider-Man #1','Historic comic book issue',3250],
    ['lego','LEGO Millennium Falcon','Collectible building set',549],
    ['watch','Rolex Submariner','Classic collectible watch',8900],
    ['record','The Beatles – Abbey Road','Classic vinyl album',175],
    ['shoe','Air Jordan 1 Retro','Iconic sneaker design',1495],
    ['charizard','Charizard Base Set','Classic trading card',3400],
    ['camera','Nikon FM2','Vintage film camera',450],
    ['heman','Masters of the Universe','Vintage action figure',275],
    ['guitar','Gibson Les Paul','Collectible guitar',4750],
    ['robot','Optimus Prime','Classic Transformers figure',375],
    ['pink','Pink Floyd – Dark Side of the Moon','Classic vinyl album',550],
    ['xmen','X-Men #1','Collectible comic issue',2100],
] as const;
type Card = {id:string; name:string; description:string; image:string|null; price:number; currency:string; handle?:string; demo?:boolean; available?:boolean};
const samples: Card[] = examples.map(([id,name,description,price]) => ({id,name,description,price,currency:'USD',image:assets+id+'.webp',demo:true}));
export default function MarketplaceHome({inventory,failed}:{inventory:MarketplaceProduct[];failed:boolean}) {
    const [query,setQuery] = useState('');
    const [category,setCategory] = useState('All');
    const [decade,setDecade] = useState<number|null>(null);
    const [year,setYear] = useState<number|null>(null);
    const [showAll,setShowAll] = useState(false);
    const [saved,setSaved] = useState<string[]>([]);
    const rail = useRef<HTMLDivElement>(null);
    const eras = useRef<HTMLDivElement>(null);
    const results = useRef<HTMLElement>(null);
    const filtered = inventory.filter(p => (category==='All'||p.category===category) && p.searchText.toLowerCase().includes(query.trim().toLowerCase()) && (year!==null?p.year===year:decade===null||p.decade===decade));
    const live:Card[] = filtered.map(p=>({...p,description:[p.category,p.year].filter(Boolean).join(' · ')}));
    const filtering = !!query.trim()||category!=='All'||decade!==null||showAll;
    const reset = () => {setQuery('');setCategory('All');setDecade(null);setYear(null);setShowAll(false);};
    const browse = () => {setShowAll(true);setTimeout(()=>results.current?.scrollIntoView({behavior:'smooth',block:'start'}),0);};
    function card(p:Card) {
        const photo = <div className={s.photo}>{p.image?<img src={p.image} alt={p.name}/>:<span>No image available</span>}</div>;
        return <article className={s.card} key={p.id}>
            {p.handle&&!p.demo?<Link href={'/marketplace/'+encodeURIComponent(p.handle)}>{photo}</Link>:photo}
            {!p.demo&&<button className={s.heart} aria-label={'Save '+p.name} aria-pressed={saved.includes(p.id)} onClick={()=>setSaved(v=>v.includes(p.id)?v.filter(x=>x!==p.id):[...v,p.id])}><Heart size={18} fill={saved.includes(p.id)?'currentColor':'none'}/></button>}
            <div className={s.details}><h3>{p.handle&&!p.demo?<Link href={'/marketplace/'+encodeURIComponent(p.handle)}>{p.name}</Link>:p.name}</h3><p>{p.description}</p><strong>{new Intl.NumberFormat('en-US',{style:'currency',currency:p.currency}).format(p.price)}</strong>{p.demo&&<small>Design preview · not for sale</small>}{p.available===false&&<small>Sold out</small>}</div>
        </article>;
    }
    return <main className={s.home}>
        <div className={s.era}><button className={s.arrow} aria-label="Earlier eras" onClick={()=>eras.current?.scrollBy({left:-400,behavior:'smooth'})}><ChevronLeft/></button><div className={s.eraRail} ref={eras}><button className={decade===null?s.active:''} onClick={()=>{setDecade(null);setYear(null);}}>All eras</button>{Array.from({length:13},(_,i)=>2020-i*10).map(d=><button key={d} className={decade===d?s.active:''} onClick={()=>{setDecade(d);setYear(null);}}><b>{d}s</b><small>{d}–{Math.min(d+9,2026)}</small></button>)}</div><button className={s.arrow} aria-label="More eras" onClick={()=>eras.current?.scrollBy({left:400,behavior:'smooth'})}><ChevronRight/></button></div>
        {decade!==null&&<div className={s.yearRail}><button onClick={()=>setYear(null)} className={year===null?s.active:''}>Entire decade</button>{Array.from({length:Math.min(10,2027-decade)},(_,i)=>decade+i).map(y=><button key={y} className={year===y?s.active:''} onClick={()=>setYear(y)}>{y}</button>)}</div>}
        <div className={s.search}><Search size={20}/><input aria-label="Search merchandise" placeholder="Search merchandise..." value={query} onChange={e=>setQuery(e.target.value)}/></div>
        <section className={s.hero}><div><h1>{category==='All'?'Find your next great collectible.':`Explore ${category}.`}</h1><p>A marketplace for collectors, by collectors. Discover collectibles across every category and era.</p><button className={s.cta} onClick={browse}>Shop the Marketplace →</button></div></section>
        <div className={s.categoryScroller}><button className={s.arrow} aria-label="Previous categories" onClick={()=>rail.current?.scrollBy({left:-rail.current.clientWidth,behavior:'smooth'})}><ChevronLeft/></button><div className={s.categoryRail} ref={rail}>{categories.map((c,i)=>{const Icon=icons[i]??Package;return <button key={c} aria-pressed={category===c} className={category===c?s.categorySelected:''} onClick={()=>{setCategory(category===c?'All':c);setShowAll(false);}}><Icon size={64} strokeWidth={1.35}/><b>{c}</b></button>;})}</div><button className={s.arrow} aria-label="Next categories" onClick={()=>rail.current?.scrollBy({left:rail.current.clientWidth,behavior:'smooth'})}><ChevronRight/></button></div>
        <section ref={results} className={s.section}>
            {filtering?<><div className={s.heading}><h2>{category==='All'?'Marketplace results':category}</h2><button onClick={reset}>Clear filters</button></div><div className={s.grid}>{live.map(card)}</div>{!live.length&&<p>{failed?'Marketplace inventory is temporarily unavailable.':'No matching collectibles.'}</p>}</>:<><div className={s.heading}><div><h2>Featured Collectibles</h2><p>A curated selection of standout items from across the collecting world.</p></div><button onClick={browse}>See more →</button></div><div className={s.masonry}>{(live.length>=9?live.slice(0,9):samples.slice(0,9)).map(card)}</div>{live.length<9&&<p className={s.note}>Illustrative featured selection while inventory is being added.</p>}</>}
        </section>
        {!filtering&&<><section className={s.ad}><div><h2>Turn your collection into opportunity.</h2><p>Connect with a community of passionate collectors.</p><Link className={s.cta} href="/my-collection">My collection →</Link></div></section>
        <section className={s.section}><h2>Featured Brands to Shop</h2><div className={s.brands}>{['Topps','PSA','NIKE','Funko','LEGO'].map(b=><button key={b} onClick={()=>setQuery(b)} aria-label={"Shop "+b}><img src={assets+"brand-"+b+".webp"} alt={b}/></button>)}</div></section>
        <section className={s.section}><div className={s.heading}><div><h2>Newly Listed Collectibles</h2><p>Explore the Marketplace inventory.</p></div><button onClick={browse}>See more →</button></div><div className={s.grid}>{(live.length?live.slice(0,6):[samples[0],samples[1],samples[7],samples[9],samples[10],samples[11]]).map(card)}</div>{failed&&<p>Live inventory temporarily unavailable.</p>}</section>
        <section className={s.section}><div className={s.heading}><div><h2>Collector Favorites</h2><p>Illustrative collectible selections.</p></div><button onClick={browse}>See more →</button></div><div className={s.grid}>{[samples[2],samples[3],samples[12],samples[13],samples[14],samples[15]].map(card)}</div></section>
        <section className={s.bottom}><h2>Rediscover. Collect. Connect.</h2><p>Find your next collectible and connect with the community.</p><Link href="/community">Explore the community →</Link></section></>}
        <footer className={s.footer}><b>collect again.</b><div><Link href="/marketplace">Marketplace</Link><Link href="/community">Community</Link><Link href="/tradespace">Tradespace</Link><Link href="/directory">Directory</Link></div></footer>
    </main>;
}
