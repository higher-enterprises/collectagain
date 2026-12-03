'use client';
import Link from 'next/link';
import CatalogGrid from '@/components/catalog-grid';
import { useFilters } from '@/components/section-shell';
export default function Browse() {
    const { query, category, decade } = useFilters();
    return <>
        {!query && category === 'All' && decade === null && <>
            <section className="hero">
                <div className="hero-copy">
                    <span className="eyebrow">COLLECTOR STORIES</span>
                    <h1>The things<br />you love.<br />The people<br />who get it.</h1>
                    <p>Rediscover. Collect. Connect.</p>
                    <div className="actions">
                        <Link className="primary" href="/marketplace">Shop collectibles →</Link>
                        <Link className="outline" href="/my-collection">Showcase your collection</Link>
                    </div>
                </div>
            </section>
            <div className="features">
                {[['Community', 'Meet fellow collectors', '/community'], ['Tradespace', 'Find cards to trade', '/tradespace'], ['Marketplace', 'Find your next collectible', '/marketplace'], ['Directory', 'Find dealers and shops', '/directory']].map(([t, d, u]) => <Link className="feature" key={u} href={u}>
                    <div>
                        <strong>
                            {t}
                        </strong>
                        <p>
                            {d}
                        </p>
                    </div>
                </Link>)}
            </div>
        </>}
        <CatalogGrid />
        <section className="editorial">
            <article className="story">
                <img src="/images/collector.webp" alt="Collector"/>
                <div>
                    <span className="eyebrow">COLLECTOR STORIES</span>
                    <h2>Every collection has a story.</h2>
                    <Link href="/community">Meet the community →</Link>
                </div>
            </article>
            <article className="join">
                <h2>Make a home for yours.</h2>
                <Link className="primary" href="/my-collection">My collection</Link>
            </article>
        </section>
    </>;
}
