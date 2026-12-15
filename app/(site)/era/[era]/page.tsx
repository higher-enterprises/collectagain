import EditorialEraScroller from '@/components/editorial-era-scroller';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {parseEra} from '@/lib/eras';
import {currentYear,loadGuide,periods} from '@/lib/era-guide';
import EraCarousel from '@/components/home/era-carousel';
import s from '@/components/era-guide.module.css';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{era:string}>}){
 const decade=parseEra((await params).era);if(decade===null)notFound();
 const guide=await loadGuide(decade);const period=periods.find(p=>decade>=p.start&&decade<=p.end)!;const end=Math.min(decade+9,currentYear);const image=`/images/home/eras/${decade}.webp`;
 return <main><EditorialEraScroller decade={decade}/><div className={s.page}><Link href="/eras">Eras</Link> / {decade}s<section className={s.hero}><div className={s.heroText}><h1>The <span className={s.accent}>{decade}s</span></h1><p>{decade}–{end}</p></div><img src={guide?.image_url||image} alt={`${decade}s collectibles`}/></section><section className={s.overview}><img src={guide?.image_url||image} alt=""/><div><small className={s.accent}>ERA HIGHLIGHT</small><h2>The {decade}s</h2><p>{guide?.description||period.description}</p></div><aside className={s.highlights}><h2>Era highlights</h2><ul>{(guide?.highlights?.length?guide.highlights:period.highlights).map(h=><li key={h}>{h}</li>)}</ul></aside></section><section className={s.brands}><strong>Popular brands from the {decade}s</strong>{!guide?.brands.length&&<span>Historical brand profiles coming soon.</span>}{(guide?.brands??[]).map(b=>b.logo_url?<img key={b.name} src={b.logo_url} alt={b.name}/>:<strong key={b.name}>{b.name}</strong>)}</section><h2 className={s.sectionTitle}>Explore by Year</h2><div className={s.years}>{Array.from({length:end-decade+1},(_,i)=>decade+i).map(y=>{const row=guide?.years.find(r=>r.year===y);return <article className={s.year} key={y}><img src={row?.image_url||image} alt={row?.image_url?`Collectible from ${y}`:`Representative ${decade}s imagery`}/><div className={s.yearBody}><h3>{y}</h3><p>{row?.description||`Explore the history and culture of ${y}.`}</p><Link href={`/era/${decade}s/${y}`}>Explore {y} →</Link></div></article>})}</div><div className={s.rail}><EraCarousel/></div></div></main>;
}
