'use client';
import { useFilters } from './section-shell';
import { products } from '@/lib/catalog';
import { Heart } from 'lucide-react';
import type { MarketplaceProduct } from '@/lib/shopify/types';
import Link from 'next/link';
import { useState } from 'react';
export default function CatalogGrid({ market = false, inventory = [], failed = false }: {
    market?: boolean;
    inventory?: MarketplaceProduct[];
    failed?: boolean;
}) {
    const { query, category, subcategory, decade, year, reset } = useFilters();
    const [saved, setSaved] = useState<string[]>([]);
    const items: MarketplaceProduct[] = market ? inventory : products.map(p => ({ ...p,
        decade: Math.floor(p.year / 10) * 10, currency: 'USD', image: `/images/${p.id}.webp`,
        available: true, searchText: `${p.name} ${p.category}`.toLowerCase(),
    }));
    const filtered = items.filter(p => (category === 'All' || p.category === category) &&
        (!subcategory || (!market && products.some(sample=>sample.id===p.id && sample.subcategory===subcategory))) &&
        p.searchText.includes(query.toLowerCase()) &&
        (year !== null ? p.year === year : decade === null || p.decade === decade));
    return <section>
        <div className="section-head">
            <h2>
                {market ? 'Marketplace' : 'Explore collectibles'}
            </h2>
            <button onClick={reset}>Clear filters</button>
        </div>
        <div className="products">
            {filtered.map(p => <article className="product" key={p.id}>
                <div className="product-photo">
                    {market && p.handle ? <Link href={`/marketplace/${encodeURIComponent(p.handle)}`} style={{display:'block',height:'100%'}}>{p.image ? <img src={p.image} alt={p.name}/> : <span>No image available</span>}</Link> : p.image ? <img src={p.image} alt={p.name}/> : <span>No image available</span>}
                    <button className="favorite" aria-label={`Save ${p.name}`} onClick={() => setSaved(s => s.includes(p.id) ? s.filter(x => x !== p.id) : [...s, p.id])}>
                        <Heart size={18} fill={saved.includes(p.id) ? '#df590b' : 'none'}/>
                    </button>
                </div>
                <small>{p.category}{p.year !== null ? ` · ${p.year}` : ''}</small>
                <h3>
                    {market && p.handle ? <Link href={`/marketplace/${encodeURIComponent(p.handle)}`}>{p.name}</Link> : p.name}
                </h3>
                {market ? <strong>{new Intl.NumberFormat('en-US', { style: 'currency', currency: p.currency }).format(p.price)}{!p.available && ' · Sold out'}</strong> : <small>Collection showcase</small>}
            </article>)}
        </div>
        {!filtered.length && <p className="empty">{market ? failed ? 'Marketplace inventory is temporarily unavailable.' : inventory.length ? 'No matching collectibles.' : 'No products published to the Marketplace yet.' : 'No matching sample items.'}</p>}
        {!market && <p className="demo-note">Illustrative catalog · not live inventory</p>}
    </section>;
}
