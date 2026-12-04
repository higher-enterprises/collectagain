'use client';
import { createContext, useContext, useState } from 'react';
import {
    Search,
    ChevronLeft,
    ChevronRight,
    SlidersHorizontal,
    LayoutGrid,
    Bot,
    Contact,
    Layers,
    BookOpen,
    Coins,
    Stamp,
    Trophy,
    Hourglass,
    Gamepad2,
    Disc3,
    Clapperboard,
    Library,
    Palette,
    Footprints,
    Package,
    type LucideIcon,
} from 'lucide-react';
import { useRef } from 'react';
import CategoryTree from './category-tree';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
const categoryIcons: Record<string, LucideIcon> = {
    'All': LayoutGrid,
    'Toys & Figures': Bot,
    'Sports Cards': Contact,
    'Trading Cards': Layers,
    'Comics': BookOpen,
    'Coins & Currency': Coins,
    'Stamps': Stamp,
    'Sports Memorabilia': Trophy,
    'Antiques & Vintage': Hourglass,
    'Video Games': Gamepad2,
    'Vinyl & Music': Disc3,
    'Movies & TV': Clapperboard,
    'Books & Magazines': Library,
    'Art': Palette,
    'Sneakers': Footprints,
    'Other Collectibles': Package,
};

export const Filters = createContext({ query: '', category: 'All', subcategory: '', decade: null as number | null, year: null as number | null, reset: () => { } });
export const useFilters = () => useContext(Filters);
export default function SectionShell({ title, options, placeholder, eras = false, navigation = [], children }: {
    title: string;
    options: string[];
    placeholder: string;
    eras?: boolean;
    navigation?: {
        label: string;
        href: string;
    }[];
    children: React.ReactNode;
}) {
    const path = usePathname();
    const showCategoryIcons = path === '/' || path === '/marketplace';
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('All');
    const [subcategory,setSubcategory]=useState('');
    const [decade, setDecade] = useState<number | null>(null);
    const [year, setYear] = useState<number | null>(null);
    const [open, setOpen] = useState(false);
    const rail = useRef<HTMLDivElement>(null);
    const reset = () => { setQuery(''); setCategory('All'); setSubcategory(''); setDecade(null); setYear(null); };
    return <Filters.Provider value={{ query, category, subcategory, decade, year, reset }}>
        <div className="shell section-shell" style={path === '/' ? ({'--sidebar-width':'320px'} as React.CSSProperties) : undefined}>
            <aside className={open ? 'open' : ''}>
                <div className="aside-title">
                    {title}
                </div>
                {navigation.map(n => <Link key={n.href} href={n.href} className={'category ' + (path === n.href ? 'chosen' : '')} aria-current={path === n.href ? 'page' : undefined}>
                    {n.label}
                </Link>)}
                {options.length > 0 && path === '/' && <CategoryTree options={options} category={category} subcategory={subcategory} onSelect={(p,c)=>{setCategory(p);setSubcategory(c);}}/>}
                {options.length > 0 && path !== '/' && ['All', ...options].map(c => {
                    const CategoryIcon = categoryIcons[c] ?? Package;

                    return (
                        <div key={c}>
                        <button
                            key={c}
                            className={'category ' + (category === c ? 'chosen' : '')}
                            onClick={() => {setCategory(c);setSubcategory('')}}
                            aria-pressed={category === c}
                        >
                            {showCategoryIcons && (
                                <CategoryIcon size={18} strokeWidth={1.75} aria-hidden="true" />
                            )}
                            <span>{c}</span>
                        </button>

                        </div>
                    );
                })}
            </aside>
            <main>
                {eras && <>
                    <div className="era">
                        <button className="round" aria-label="Scroll left" onClick={() => rail.current?.scrollBy({ left: -400, behavior: 'smooth' })}>
                            <ChevronLeft size={18}/>
                        </button>
                        <div className="decades" ref={rail}>
                            <button className={decade === null ? 'selected' : ''} onClick={() => { setDecade(null); setYear(null); }}>All eras</button>
                            {Array.from({ length: 13 }, (_, i) => 2020 - i * 10).map(d => <button key={d} className={decade === d ? 'selected' : ''} onClick={() => { setDecade(d); setYear(null); }}>
                                <strong>{d}s</strong>
                                <small>{d}–{Math.min(d + 9, 2025)}</small>
                            </button>)}
                        </div>
                        <button className="round" aria-label="Scroll right" onClick={() => rail.current?.scrollBy({ left: 400, behavior: 'smooth' })}>
                            <ChevronRight size={18}/>
                        </button>
                    </div>
                    {decade !== null && <div className="years">
                        <button className={year === null ? 'selected' : ''} onClick={() => setYear(null)}>Entire decade</button>
                        {Array.from({ length: Math.min(10, 2026 - decade) }, (_, i) => Math.min(decade + 9, 2025) - i).map(y => <button key={y} className={year === y ? 'selected' : ''} onClick={() => setYear(y)}>
                            {y}
                        </button>)}
                    </div>}
                </>}
                <div className="interior-search">
                    <button className="mobile-toggle" onClick={() => setOpen(!open)} aria-label="Toggle filters">
                        <SlidersHorizontal />
                    </button>
                    <div className="search">
                        <Search size={20}/>
                        <input value={query} onChange={e => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder}/>
                    </div>
                </div>
                {children}
                <footer>collect again<span>.</span> &nbsp; Rediscover. Collect. Connect.</footer>
            </main>
        </div>
    </Filters.Provider>;
}
