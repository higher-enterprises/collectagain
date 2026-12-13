import { Archive, ArrowLeftRight, Store, UsersRound, Layers } from 'lucide-react';
import HomeUnfiltered from './home-unfiltered';
import s from './home-collection-opportunities.module.css';
const options = [
 { Icon: Archive, title: 'Organize your collection', text: 'Catalog your collectibles and keep track of what you own.', href: '/my-collection' },
 { Icon: ArrowLeftRight, title: 'Trade for what you want', text: 'Find fellow collectors and exchange items from your collection.', href: '/tradespace' },
 { Icon: Store, title: 'Sell or consign your collectibles', text: 'Explore selling and consignment opportunities with collecting professionals.', href: '/pros' },
 { Icon: UsersRound, title: 'Share what you love', text: 'Connect with collectors and share the stories behind your finds.', href: '/community' },
];
export default function HomeCollectionOpportunities(){return <HomeUnfiltered><section className={s.panel} aria-labelledby="collection-opportunities-title"><div className={s.intro}><Layers size={26} aria-hidden="true"/><h2 id="collection-opportunities-title">Your collection. Your possibilities.</h2><p>Collect, connect, trade and give your treasures a new home.</p></div><div className={s.options}>{options.map(({Icon,title,text,href})=><div key={href} className={s.option}><Icon size={22} aria-hidden="true"/><div><strong>{title}</strong><p>{text}</p></div></div>)}</div></section></HomeUnfiltered>}
