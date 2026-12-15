'use client';

import { useRouter } from 'next/navigation';
import EraCarousel from '@/components/home/era-carousel';
import { decades } from '@/lib/eras';

export default function DiscoverPage() {
    const router = useRouter();
    const currentYear = new Date().getFullYear();

    return (
        <main>
            <div className="era">
                <div className="decades">
                    <button className="selected" aria-current="page">All eras</button>
                    {decades.map(decade => (
                        <button key={decade} type="button" onClick={() => router.push(`/era/${decade}s`)}>
                            <strong>{decade}s</strong>
                            <small>{decade}–{Math.min(decade + 9, currentYear)}</small>
                        </button>
                    ))}
                </div>
            </div>
            <h1>Discover</h1>
            <EraCarousel />
        </main>
    );
}
