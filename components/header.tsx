'use client';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Compass, UsersRound, ArrowLeftRight, Store, Gavel, MapPin, Bell, MessageCircle, Wallet, ShoppingBag, Newspaper } from 'lucide-react';
import styles from './header-era.module.css';
import HeaderAccount from './header-account';
import ChatUnread from './chat-unread';
import NotificationUnread from './notification-unread';
const links = [
    { name: 'Discover', url: '/eras', Icon: Compass },
    { name: 'Community', url: '/community', Icon: UsersRound },
    { name: 'Tradespace', url: '/tradespace', Icon: ArrowLeftRight },
    { name: 'Marketplace', url: '/marketplace', Icon: Store },
    { name: 'Auctions', url: '/auctions', Icon: Gavel },
    { name: 'Pros', url: '/pros', Icon: MapPin },
    { name: 'Newsroom', url: '/newsroom', Icon: Newspaper },
];
const actions = [
    { name: 'Notifications', url: '/community/notifications', Icon: Bell },
    { name: 'Messages', url: '/community/messages', Icon: MessageCircle },
    { name: 'Wallet', url: '/wallet', Icon: Wallet },
    { name: 'Shopping bag', url: '/marketplace/cart', Icon: ShoppingBag },
];
export default function Header({ membership = 'visitor' }: { membership?: import('@/lib/access-policy').Membership }) {
    const path = usePathname();
    const era = path.match(/^\/era\/(\d{4}s)\/?$/)?.[1];
    const theme: { collage?: string; background?: string } | undefined = era && /^(?:18[0-9]0|19[0-9]0|20[0-2]0)s$/.test(era) ? { background: `/images/eras/${era}-header.svg${era === '1980s' ? '' : '?v=2'}` } : undefined;
    const inner = useRef<HTMLDivElement>(null);
    const logo = useRef<HTMLAnchorElement>(null);
    const nav = useRef<HTMLElement>(null);
    const actionGroup = useRef<HTMLDivElement>(null);
    const [art, setArt] = useState({ left: 0, width: 0 });
    useLayoutEffect(() => {
        if (!theme || !inner.current || !logo.current || !nav.current || !actionGroup.current) return;
        const elements = [inner.current, logo.current, nav.current, actionGroup.current];
        const measure = () => {
            const [frame, , menu, actions] = elements.map(el => el.getBoundingClientRect());
            const last = nav.current?.lastElementChild?.getBoundingClientRect() ?? menu;
            const first = actionGroup.current?.firstElementChild?.getBoundingClientRect() ?? actions;
            const gap = first.left - last.right;
            const width = window.innerWidth > 1000 && gap > 32 ? Math.min(130, gap - 24) : 0;
            setArt({ left: (last.right + first.left - width) / 2 - frame.left, width });
        };
        measure();
        const observer = new ResizeObserver(measure);
        elements.forEach(el => observer.observe(el));
        window.addEventListener('resize', measure);
        return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
    }, [theme?.collage, theme?.background]);
    return <header className="global-header">
        <div className="header-inner" ref={inner} style={theme ? { position: 'relative' } : undefined}>
            <Link ref={logo} className={`logo${theme?.collage ? ` ${styles.decoratedLogo}` : ''}`} href="/home" aria-label="Collect Again home">{theme?.collage && <img className={styles.collage} src={theme.collage} alt="" aria-hidden="true" onError={e => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement?.classList.remove(styles.decoratedLogo); }}/>}collect<br />again<span>.</span></Link>
            {theme?.background && art.width > 0 && <img key={theme.background} className={styles.background} style={{ left: art.left, width: art.width }} src={theme.background} alt="" aria-hidden="true"/>}
            <nav ref={nav} className="primary-nav" aria-label="Primary navigation">
                {links.map(({ name, url, Icon }) => {
                const active = url === '/eras' ? (path === '/eras' || path.startsWith('/era/')) : path === url || path.startsWith(url + '/');
                return <Link key={url} href={url} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} style={name === 'Messages' ? { position: 'relative' } : undefined}>
                    <Icon size={23} strokeWidth={1.7}/>
                    {name === 'Messages' && <ChatUnread />}
                    <span>
                        {name}
                    </span>
                </Link>;
                })}
            </nav>
            <div ref={actionGroup} className="header-actions">
                {actions.filter(a => membership === 'member' || membership === 'admin' || a.url === '/marketplace/cart').map(({ name, url, Icon }) => <Link key={url} href={url} aria-label={name} title={name} className={path === url ? 'current' : ''} style={{position:'relative'}}>
                    <Icon size={22} strokeWidth={1.7}/>
                    {name === 'Notifications' && <NotificationUnread />}
                    {name === 'Messages' && <ChatUnread />}
                </Link>)}
                {membership === 'visitor' ? <><Link href="/login">Sign in</Link><Link href="/waitlist">Join</Link></> : <HeaderAccount /> }
            </div>
        </div>
    </header>;
}
