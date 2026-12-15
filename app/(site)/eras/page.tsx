import EditorialEraScroller from '@/components/editorial-era-scroller';
import Link from 'next/link';
import EraCarousel from '@/components/home/era-carousel';
import {decades} from '@/lib/eras';
import {periods} from '@/lib/era-guide';
import s from '@/components/era-guide.module.css';
export const metadata={title:'Collecting Through the Eras | Collect Again'};
export default function Page(){return <main><EditorialEraScroller/><div className={s.page}><section className={s.hero}><div className={s.heroText}><h1>Collecting Through the <span className={s.accent}>Eras</span></h1><p>A chronological look at the people, culture and collectibles that have shaped generations of collectors.</p></div><img src="/images/home/hero.webp" alt="Collectibles across generations"/></section><nav className={s.timeline} aria-label="Decade timeline">{[...decades].reverse().map(d=><Link key={d} href={`/era/${d}s`}>{d}s</Link>)}</nav><div className={s.periods}>{periods.map(p=><article className={s.period} key={p.start}><img src={`/images/home/eras/${p.image}.webp`} alt=""/><div><small className={s.accent}>{p.label}</small><h2>{p.start}–{p.end}</h2><strong className={s.accent}>{p.title}</strong><p>{p.description}</p><strong>Notable collectibles</strong><ul>{p.highlights.map(h=><li key={h}>{h}</li>)}</ul><div className={s.links}>{decades.filter(d=>d>=p.start&&d<=p.end).reverse().map(d=><Link key={d} href={`/era/${d}s`}>{d}s</Link>)}</div></div></article>)}</div><div className={s.rail}><EraCarousel/></div></div></main>}
