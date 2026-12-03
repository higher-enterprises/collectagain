'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';
import { Media } from '@/components/collector-account';
import { useFilters } from '@/components/section-shell';
type C = {
    id: string;
    name: string;
    description: string;
    cover_url: string | null;
    profiles: {
        username: string;
    } | null;
};
export default function PublicCollections() {
    const [cs, C] = useState<C[]>([]);
    const { query, category, decade, year } = useFilters();
    useEffect(() => { async function run() { try {
        const { data } = await getSupabase().from('collections').select('id,name,description,cover_url,profiles(username)').eq('is_public', true).limit(24);
        C((data ?? []) as unknown as C[]);
    }
    catch { } } void run(); }, []);
    if (category !== 'All' || decade !== null || year !== null)
        return null;
    return <section className="account-card">
        <h2>Collector showcases</h2>
        <div className="account-grid">
            {cs.filter(c => c.profiles?.username && `${c.name} ${c.description}`.toLowerCase().includes(query.toLowerCase())).map(c => <Link key={c.id} href={'/collectors/' + c.profiles?.username}>
                <Media path={c.cover_url}/>
                <h3>
                    {c.name}
                </h3>
                <p>@{c.profiles?.username}</p>
            </Link>)}
        </div>
        <Link href="/my-collection">Showcase your collection →</Link>
    </section>;
}
