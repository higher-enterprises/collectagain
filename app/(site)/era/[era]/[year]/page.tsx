import EditorialEraScroller from '@/components/editorial-era-scroller';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {parseEra} from '@/lib/eras';
import {currentYear,loadGuide} from '@/lib/era-guide';
import s from '@/components/era-guide.module.css';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{era:string;year:string}>}){const {era,year}=await params;const d=parseEra(era);const y=Number(year);if(d===null||!/^\d{4}$/.test(year)||y<d||y>d+9||y>currentYear)notFound();const guide=await loadGuide(d);const row=guide?.years.find(r=>r.year===y);return <main><EditorialEraScroller decade={d}/><div className={s.page}><Link href="/eras">Eras</Link> / <Link href={`/era/${era}`}>{era}</Link> / {y}<section className={s.hero}><div className={s.heroText}><h1>{y}</h1><p>{row?.description||`Explore the history and culture of ${y}.`}</p></div><img src={row?.image_url||`/images/home/eras/${d}.webp`} alt={row?.image_url?`Collectible from ${y}`:`Representative ${era} imagery`}/></section></div></main>}
