'use client';
import type { ReactNode } from 'react';
import { useFilters } from '@/components/section-shell';
export default function HomeUnfiltered({ children }: {
    children: ReactNode;
}) {
    const { query, category, decade } = useFilters();
    return !query && category === 'All' && decade === null ? children : null;
}
