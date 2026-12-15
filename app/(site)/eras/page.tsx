import EditorialEraScroller from '@/components/editorial-era-scroller';
import Link from 'next/link';
import EraCarousel from '@/components/home/era-carousel';
import {decades} from '@/lib/eras';
import {currentYear, loadGuide} from '@/lib/era-guide';
import {decadeDescriptions} from '@/lib/era-decade-descriptions';
import s from '@/components/era-guide.module.css';
import grid from '@/components/era-decade-grid.module.css';
export const metadata={title:'Collecting Through the Eras | Collect Again'};
export const dynamic = 'force-dynamic';
export default async function Page() {
    const ordered = [...decades].sort((a, b) => a - b);
    const guides = await Promise.all(ordered.map(async decade => ({ decade, guide: await loadGuide(decade) })));
    return <main><EditorialEraScroller/><div className={s.page}><section className={s.hero}><div className={s.heroText}><h1>Collecting Through the <span className={s.accent}>Eras</span></h1><p>A chronological look at the people, culture and collectibles that have shaped generations of collectors.</p></div><img src="/images/home/hero.webp" alt="Collectibles across generations"/></section><nav className={s.timeline} aria-label="Decade timeline">{[...decades].reverse().map(d=><Link key={d} href={`/era/${d}s`}>{d}s</Link>)}</nav><div className={grid.decadeGrid}>
    {guides.map(({ decade, guide }) => (
        <article className={grid.decadeCard} key={decade}>
            <Link href={`/era/${decade}s`}>
                <img src={`/images/home/eras/${decade}.webp`} alt={`${decade}s collectibles`} />
            </Link>
            <div className={grid.decadeBody}>
                <h2>{decade}s</h2>
                <small>{decade}–{Math.min(decade + 9, currentYear)}</small>
                <p>{guide?.description?.trim() || decadeDescriptions[decade] || `Explore collecting in the ${decade}s.`}</p>
                <Link href={`/era/${decade}s`}>Explore the {decade}s →</Link>
            </div>
        </article>
    ))}
</div><div className={s.rail}><EraCarousel/></div></div></main>}
