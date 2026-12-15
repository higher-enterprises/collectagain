'use client';

import { useRouter } from 'next/navigation';
import { decades } from '@/lib/eras';

export default function EditorialEraScroller({ decade }: { decade?: number }) {
    const router = useRouter();
    const currentYear = new Date().getFullYear();

    return (
        <div className="era">
            <div className="decades">
                <button type="button" className={decade === undefined ? 'selected' : ''} aria-current={decade === undefined ? 'page' : undefined} onClick={() => router.push('/eras')}>All eras</button>
                {decades.map(d => (
                    <button key={d} type="button" className={d === decade ? 'selected' : ''} aria-current={d === decade ? 'page' : undefined} onClick={() => router.push(`/era/${d}s`)}>
                        <strong>{d}s</strong>
                        <small>{d}–{Math.min(d + 9, currentYear)}</small>
                    </button>
                ))}
            </div>
        </div>
    );
}
