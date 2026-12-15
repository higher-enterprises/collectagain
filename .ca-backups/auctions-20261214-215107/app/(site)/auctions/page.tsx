import AuctionCard from '@/components/auctions/auction-card';
import {getAuctionStoreLinks} from '@/lib/directory-server';
import { Search } from 'lucide-react';
import {parseEra,decades} from '@/lib/eras';
import type { Metadata } from 'next';
import { categories } from '../../../lib/auctions/categories';
import { providers } from '../../../lib/auctions/registry';
import type { AuctionQuery, AuctionResult } from '../../../lib/auctions/types';
import AuctionCategoryFilter from '@/components/auction-category-filter';
import {validSubcategory} from '@/lib/collectible-subcategories';
import s from './auctions.module.css';
export const metadata:Metadata={title:'Auctions | Collect Again',description:'Discover live collectible auctions from eBay.'};
export const dynamic='force-dynamic';
type Params=Record<string,string|string[]|undefined>;
export default async function Auctions({searchParams}:{searchParams:Promise<Params>}){const p=await searchParams;const get=(k:string)=>typeof p[k]==='string'?p[k] as string:'';const money=(k:string)=>/^\d{1,8}(\.\d{1,2})?$/.test(get(k))?get(k):'';const era=parseEra(get('era'));const q:AuctionQuery={era:era??undefined,q:get('q').trim().slice(0,100),category:categories.some(c=>c[0]===get('category'))?get('category'):'',subcategory:validSubcategory(get('category'),get('subcategory')),min:money('min'),max:money('max'),hours:['1','6','24','168'].includes(get('hours'))?get('hours'):'',condition:'',country:'',free:false,sort:['ending','new','low','high'].includes(get('sort'))?get('sort'):'ending',page:Math.min(400,Math.max(1,Math.floor(Number(get('page'))||1)))};
 let result:AuctionResult={items:[],total:0,hasNext:false};let error='';try{if(q.min&&q.max&&Number(q.min)>Number(q.max))throw new Error('Minimum price must not exceed maximum price.');result=await providers.ebay.search(q)}catch(e){error=e instanceof Error?e.message:'Auctions unavailable.'}
 const stores=await getAuctionStoreLinks(result.items.flatMap(item=>item.seller?[item.seller]:[]));
 const link=(changes:Record<string,string>)=>'/auctions?'+new URLSearchParams({...Object.fromEntries(Object.entries(q).map(([k,v])=>[k,k==='free'?(v?'1':''):String(v??'')])),era:era?`${era}s`:'',...changes}).toString();
 return <div className={s.page}>
      <section className={s.compactHero} aria-labelledby="auction-heading">
        <div className={s.compactCopy}>
          <span className={s.compactEyebrow}>AUCTIONS</span>
          <h1 id="auction-heading">Bid on your next great collectible.</h1>
          <p>Discover live auctions across generations of collecting.</p>
        </div>
        <div className={s.compactArt} aria-hidden="true">
          <div className={s.compactOrbit} />
          <div className={s.compactTile}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="m14 13-8.5 8.5a2.12 2.12 0 0 1-3-3L11 10" />
              <path d="m16 16 6-6M8 8l6-6M9 7l8 8M13 3l8 8" />
            </svg>
          </div>
          <div className={s.compactSmallTile}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="m14 13-8.5 8.5a2.12 2.12 0 0 1-3-3L11 10" />
              <path d="m16 16 6-6M8 8l6-6M9 7l8 8M13 3l8 8" />
            </svg>
          </div>
        </div>
      </section>
      <div className={s.body}><form id="auction-filter" className={s.filters} action="/auctions"><h2>Filter Auctions</h2><label>Era<select name="era" defaultValue={era?`${era}s`:""}><option value="">All eras</option>{decades.map(d=><option key={d} value={`${d}s`}>{d}s</option>)}</select></label><AuctionCategoryFilter key={q.category+":"+q.subcategory} category={q.category} subcategory={q.subcategory||""}/><label>Price range (USD)<span className={s.range}><input aria-label="Minimum price" name="min" type="number" min="0" step="0.01" defaultValue={q.min} placeholder="Min"/><input aria-label="Maximum price" name="max" type="number" min="0" step="0.01" defaultValue={q.max} placeholder="Max"/></span></label><fieldset><legend>Time remaining</legend>{[['','Any time'],['1','Ending in 1 hour'],['6','Ending in 6 hours'],['24','Ending in 24 hours'],['168','Ending in 7 days']].map(([v,t])=><label className={s.check} key={v}><input type="radio" name="hours" value={v} defaultChecked={q.hours===v}/>{t}</label>)}</fieldset><div className={s.actions}><button type="submit">Apply filters</button><a href="/auctions">Clear all</a></div></form><section id="auction-results" className={s.results}><div className="interior-search"><div className="search"><Search size={20} aria-hidden="true"/><input form="auction-filter" name="q" defaultValue={q.q} placeholder="Search auctions for collectibles…" aria-label="Search auctions"/></div><button className={s.searchSubmit} form="auction-filter" type="submit">Search</button></div><div className={s.toolbar}><strong>{error?'Live auctions':era?`${result.items.length} year-matched auctions on this page`:`${result.total.toLocaleString()} matching auctions`}</strong><label>Sort by <select form="auction-filter" name="sort" defaultValue={q.sort}><option value="ending">Ending soon</option><option value="new">Newly listed</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></label><button form="auction-filter" type="submit">Apply sort</button></div>{error?<div role="alert" className={s.notice}>{error} Please try again later.</div>:!result.items.length?<div className={s.notice}>No eligible auction listings returned. Try another category or search.</div>:<div className={s.grid}>{result.items.map(i=><AuctionCard key={i.providerId+':'+i.id} item={i} store={stores.get(i.seller?.toLowerCase()??'')}/>)}</div>}<div className={s.pagination}>{q.page>1&&<a href={link({page:String(q.page-1)})}>← Previous</a>}<span>Page {q.page}</span>{result.hasNext&&<a href={link({page:String(q.page+1)})}>Next →</a>}</div></section></div></div>
}
