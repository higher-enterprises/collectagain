'use client';
import { useState, useEffect } from 'react';
import { Users, MessagesSquare, Calendar, Mail, PanelLeftClose, PanelLeftOpen, ArrowLeftRight, Heart, History, UserRound, Search, ChevronLeft, ChevronRight, SlidersHorizontal, LayoutGrid, Bot, Contact, Layers, BookOpen, Coins, Stamp, Trophy, Hourglass, Gamepad2, Disc3, Clapperboard, Library, Palette, Footprints, Package, type LucideIcon, } from 'lucide-react';
import { useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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
export { Filters, useFilters } from './section-filters';
import { Filters, useSectionFilterState } from './section-filters';
export default function SectionShell({ title, options, placeholder, eras = false, navigation = [], homeFooter = false, compactNav = false, children }: {
    title: string;
    options: string[];
    placeholder: string;
    eras?: boolean;
    navigation?: {
        label: string;
        href: string;
    }[];
    homeFooter?: boolean;
    compactNav?: boolean;
    children: React.ReactNode;
}) {
    const path = usePathname();
    const router = useRouter();
    const showCategoryIcons = path === '/home' || path === '/marketplace';
    const { query, setQuery, category, setCategory, subcategory, setSubcategory, decade, setDecade, year, setYear, reset } = useSectionFilterState();
    const [open, setOpen] = useState(false);
    const [collapsed,setCollapsed] = useState(false);
    useEffect(()=>{if(compactNav)try{setCollapsed(localStorage.getItem('ca-nav-'+title)==='collapsed')}catch{}},[compactNav,title]);
    const toggleNav=()=>{const next=!collapsed;setCollapsed(next);try{localStorage.setItem('ca-nav-'+title,next?'collapsed':'expanded')}catch{}};
    const navIcons:Record<string,LucideIcon>={Profile:UserRound,Social:MessagesSquare,Collectors:Users,Discussions:MessagesSquare,Calendar,Messages:Mail,'Trade Exchange':ArrowLeftRight,'Trade Offers':Mail,'Trade History':History,'Want Lists':Heart};
    const rail = useRef<HTMLDivElement>(null);
    const currentYear = new Date().getFullYear();
    const latestDecade = Math.floor(currentYear / 10) * 10;
    const earliestDecade = 1800;
    return <Filters.Provider value={{ query, category, subcategory, decade, year, reset }}>
        <div className={"shell section-shell"+(compactNav?" ca-compact-nav"+(collapsed?" ca-nav-collapsed":""):"")} style={path === '/home' ? { gridTemplateColumns: 'minmax(0, 1fr)' } : undefined}>
            {path !== '/home' && <aside className={open ? 'open' : ''}>
                <div className="aside-title">
                    {(!compactNav || !collapsed) && title}{compactNav && <button type="button" onClick={toggleNav} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"} aria-expanded={!collapsed}>{collapsed?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}</button>}
                </div>
                {navigation.map(n => {const NavIcon=navIcons[n.label]??LayoutGrid;return <Link key={n.href} href={n.href} className={'category ' + (path === n.href ? 'chosen' : '')} aria-current={path === n.href ? 'page' : undefined} title={compactNav?n.label:undefined} aria-label={n.label}>
                    {compactNav && <NavIcon size={19} strokeWidth={1.75}/>} {(!compactNav||!collapsed)&&<span>{n.label}</span>}
                </Link>})}
                {options.length > 0 && path !== '/home' && ['All', ...options].map(c => {
                const CategoryIcon = categoryIcons[c] ?? Package;
                return (<div key={c}>
                        <button key={c} className={'category ' + (category === c ? 'chosen' : '')} onClick={() => { setCategory(c); setSubcategory(''); }} aria-pressed={category === c}>
                            {showCategoryIcons && (<CategoryIcon size={18} strokeWidth={1.75} aria-hidden="true"/>)}
                            <span>{c}</span>
                        </button>

                        </div>);
            })}
            </aside>}
            <main style={path === '/home' ? { gridColumn: '1 / -1', width: '100%', minWidth: 0, marginLeft: 0 } : undefined}>
                {eras && <>
                    <div className={path === "/" ? "era ca-home-era" : "era"}>
                        <button className="round" aria-label="Scroll left" onClick={() => rail.current?.scrollBy({ left: -400, behavior: 'smooth' })}>
                            <ChevronLeft size={18}/>
                        </button>
                        <div className="decades" ref={rail}>
                            <button className={decade === null ? 'selected' : ''} onClick={() => { setDecade(null); setYear(null); }}>All eras</button>
                            {Array.from({ length: (latestDecade - earliestDecade) / 10 + 1 }, (_, i) => latestDecade - i * 10).map(d => <button key={d} className={decade === d ? 'selected' : ''} onClick={() => { if (path === '/home')
                router.push(`/era/${d}s`);
            else {
                setDecade(d);
                setYear(null);
            } }}>
                                <strong>{d}s</strong>
                                <small>{d}–{Math.min(d + 9, currentYear)}</small>
                            </button>)}
                        </div>
                        <button className="round" aria-label="Scroll right" onClick={() => rail.current?.scrollBy({ left: 400, behavior: 'smooth' })}>
                            <ChevronRight size={18}/>
                        </button>
                    </div>
                    {decade !== null && <div className="years">
                        <button className={year === null ? 'selected' : ''} onClick={() => setYear(null)}>Entire decade</button>
                        {Array.from({ length: Math.min(10, currentYear - decade + 1) }, (_, i) => Math.min(decade + 9, currentYear) - i).map(y => <button key={y} className={year === y ? 'selected' : ''} onClick={() => setYear(y)}>
                            {y}
                        </button>)}
                    </div>}
                </>}
                <div className={homeFooter ? "interior-search ca-home-search" : "interior-search"}>
                    {path !== '/home' && <button className="mobile-toggle" onClick={() => setOpen(!open)} aria-label="Toggle filters">
                        <SlidersHorizontal />
                    </button>}
                    <div className="search">
                        <Search size={20}/>
                        <input value={query} onChange={e => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} onKeyDown={e => { if (homeFooter && e.key === "Enter") document.getElementById("home-results")?.scrollIntoView({behavior:"smooth"}); }}/>{homeFooter && <button type="button" onClick={() => document.getElementById("home-results")?.scrollIntoView({behavior:"smooth"})}>Search</button>}
                    </div>
                </div>
                {children}
              </main>
        </div>
    </Filters.Provider>;
}
