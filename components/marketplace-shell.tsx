"use client";
import { usePathname } from 'next/navigation';
import SectionShell from './section-shell';
import { categories } from '@/lib/catalog';
export default function MarketplaceShell({children}:{children:React.ReactNode}) {
    const path = usePathname();
    return path === '/marketplace' || path === '/marketplace/cart' ? <SectionShell title="Shop categories" options={categories} placeholder="Search merchandise..." eras>{children}</SectionShell> : <>{children}</>;
}
