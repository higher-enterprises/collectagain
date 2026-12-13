import Link from 'next/link';
import { UsersRound, ArrowLeftRight, Store, Gavel, MapPin, Newspaper } from 'lucide-react';
import art from './home-photography.module.css';
import HomeUnfiltered from './home-unfiltered';
export default function HomeDestinations() {
    return (<HomeUnfiltered>
    <div className={art.destinations}>
                {[
            { title: 'Community', description: 'Meet fellow collectors', href: '/community', Icon: UsersRound },
            { title: 'Tradespace', description: 'Find cards to trade', href: '/tradespace', Icon: ArrowLeftRight },
            { title: 'Marketplace', description: 'Find your next collectible', href: '/marketplace', Icon: Store },
            { title: 'Auctions', description: 'Discover collectibles at auction', href: '/auctions', Icon: Gavel },
            { title: 'Pros', description: 'Find dealers and shops', href: '/pros', Icon: MapPin },
            { title: 'Newsroom', description: 'Explore the latest collecting news', href: '/newsroom', Icon: Newspaper },
        ].map(({ title, description, href, Icon }) => <Link className={art.destination} key={href} href={href}>
                    <img className={art.tile} src={`/images/home/${href.slice(1)}.webp`} alt="" loading="lazy"/><span className={art.badge}><Icon size={26} strokeWidth={1.7} aria-hidden="true"/></span>
                    <div><strong>{title}</strong><p>{description}</p></div>
                </Link>)}
            </div>
    </HomeUnfiltered>);
}
