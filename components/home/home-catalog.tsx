'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchHomeCatalog, filterHomeCatalog, type Item } from '@/lib/home-catalog';
import CollectibleCard from '@/components/catalog/collectible-card';
import { useFilters } from '@/components/section-shell';
export default function HomeCatalog() {
    const { query, category, decade, year, reset } = useFilters();
    const [items, setItems] = useState<Item[]>([]);
    const [error, setError] = useState(false);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let active = true;
        async function load() {
            try {
                const data = await fetchHomeCatalog();
                if (active) {
                    setItems(data ?? []);
                }
            }
            catch {
                if (active) {
                    setError(true);
                }
            }
            finally {
                if (active) {
                    setLoading(false);
                }
            }
        }
        void load();
        return () => {
            active = false;
        };
    }, []);
    const filtered = filterHomeCatalog(items, { category, query, year, decade });
    return (<section>
      <div className="section-head">
        <h2>Explore collectibles</h2>

        <Link href="/catalog">
          View catalog →
        </Link>

        <button onClick={reset}>
          Clear filters
        </button>
      </div>

      <div className="products">
        {filtered.map((i) => (<CollectibleCard key={i.id} item={i}/>))}
      </div>

      {loading ? (<p>Loading collectibles…</p>) : error ? (<p>Catalog temporarily unavailable.</p>) : !filtered.length ? (<p>No matching collectibles.</p>) : null}
    </section>);
}
