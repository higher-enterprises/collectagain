'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, UsersRound, ArrowLeftRight, Store, Gavel, MapPin, Bell, MessageCircle, Wallet, ShoppingBag } from 'lucide-react';
import HeaderAccount from './header-account';
import ChatUnread from './chat-unread';
import NotificationUnread from './notification-unread';
const links = [
    { name: 'Browse', url: '/', Icon: Compass },
    { name: 'Community', url: '/community', Icon: UsersRound },
    { name: 'Tradespace', url: '/tradespace', Icon: ArrowLeftRight },
    { name: 'Marketplace', url: '/marketplace', Icon: Store },
    { name: 'Auctions', url: '/auctions', Icon: Gavel },
    { name: 'Directory', url: '/directory', Icon: MapPin },
];
const actions = [
    { name: 'Notifications', url: '/community/notifications', Icon: Bell },
    { name: 'Messages', url: '/community/messages', Icon: MessageCircle },
    { name: 'Wallet', url: '/wallet', Icon: Wallet },
    { name: 'Shopping bag', url: '/marketplace/cart', Icon: ShoppingBag },
];
export default function Header() {
    const path = usePathname();
    return <header className="global-header">
        <div className="header-inner">
            <Link className="logo" href="/" aria-label="Collect Again home">collect<br />again<span>.</span></Link>
            <nav className="primary-nav" aria-label="Primary navigation">
                {links.map(({ name, url, Icon }) => {
                const active = url === '/' ? path === '/' : path === url || path.startsWith(url + '/');
                return <Link key={url} href={url} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} style={name === 'Messages' ? { position: 'relative' } : undefined}>
                    <Icon size={23} strokeWidth={1.7}/>
                    {name === 'Messages' && <ChatUnread />}
                    <span>
                        {name}
                    </span>
                </Link>;
                })}
            </nav>
            <div className="header-actions">
                {actions.map(({ name, url, Icon }) => <Link key={url} href={url} aria-label={name} title={name} className={path === url ? 'current' : ''} style={{position:'relative'}}>
                    <Icon size={22} strokeWidth={1.7}/>
                    {name === 'Notifications' && <NotificationUnread />}
                    {name === 'Messages' && <ChatUnread />}
                </Link>)}
                <HeaderAccount />
            </div>
        </div>
    </header>;
}
