import EditorialEraScroller from '@/components/editorial-era-scroller';
import Link from 'next/link';
import { History } from 'lucide-react';
import header from '../auctions/auctions.module.css';
import {decades} from '@/lib/eras';
import {currentYear, loadGuide} from '@/lib/era-guide';
import {decadeDescriptions} from '@/lib/era-decade-descriptions';
import s from '@/components/era-guide.module.css';
import grid from '@/components/era-decade-grid.module.css';
export const metadata={title:'Collecting Through the Eras | Collect Again'};
export const dynamic = 'force-dynamic';
export default async function Page() {
    const ordered = [...decades].sort((a, b) => b - a);
    const guides = await Promise.all(ordered.map(async decade => ({ decade, guide: await loadGuide(decade) })));
    return <main><EditorialEraScroller/><div className={s.page}><section className={header.compactHero} aria-labelledby="eras-heading">
        <div className={header.compactCopy}>
            <span className={header.compactEyebrow}>DISCOVER</span>
            <h1 id="eras-heading">Collecting through the eras.</h1>
            <p>Explore generations of collecting, culture and history.</p>
        </div>
        <div className={header.compactArt} aria-hidden="true">
            <div className={header.compactOrbit} />
            <div className={header.compactTile}><History /></div>
            <div className={header.compactSmallTile}><History /></div>
        </div>
    </section><div className={grid.decadeGrid}>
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
</div></div></main>}
