import Link from 'next/link';
import { ShoppingBag, Gavel, Tag } from 'lucide-react';
import styles from './collector-account.module.css';

const destinations = {
    orders: { title: 'My Orders', icon: ShoppingBag, description: 'Review your purchases and order history.', status: 'Order history is not connected to a buyer order service yet.', href: '/marketplace/cart', action: 'View shopping bag' },
    auctions: { title: 'My Auctions', icon: Gavel, description: 'Manage auction activity.', status: 'Bids placed on eBay are managed on eBay. Collect Again does not currently synchronize personal bid history.', href: '/auctions', action: 'Browse auctions' },
    listings: { title: 'My Listings', icon: Tag, description: 'Manage collectibles available for sale or trade.', status: 'Manage item availability and consignment from your collection.', href: '/my-collection', action: 'Manage collection items' },
};

export default function ManagementDestination({ kind }: { kind: keyof typeof destinations }) {
    const entry = destinations[kind];
    const Icon = entry.icon;
    return <div className={styles.root}>
        <div className={styles.hero}><div className={styles.copy}><span className={styles.eyebrow}>MANAGEMENT</span><h1>{entry.title}</h1><p>{entry.description}</p></div><div className={styles.art}><div className={styles.tile}><Icon /></div></div></div>
        <section className="account-card" style={{ marginTop: 24 }}><p>{entry.status}</p><Link href={entry.href}>{entry.action} →</Link></section>
    </div>;
}
