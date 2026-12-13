import { Clock } from 'lucide-react';
import s from '@/app/(site)/auctions/auctions.module.css';
import { providers } from '@/lib/auctions/registry';
import type { Auction } from '@/lib/auctions/types';
import styles from './home-auctions-ending-soon.module.css';

function remaining(endsAt?: string | null) {
  const minutes = Math.max(0, Math.ceil((Date.parse(endsAt ?? '') - Date.now()) / 60000));
  if (!Number.isFinite(minutes)) return 'See auction';
  if (!minutes) return 'Ended';
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${minutes % 60}m left`
    : `${minutes}m left`;
}

export default async function HomeAuctionsEndingSoon() {
  let items: Auction[];
  try {
    const result = await providers.ebay.search({
      q: '', category: '', min: '', max: '', hours: '24', minHours: 0.5,
      condition: '', country: '', free: false, sort: 'ending', page: 1,
      affiliateReference: 'collectagain-home-auctions',
    });
    const now = Date.now();
    items = result.items.filter(item => {
      const end = Date.parse(item.endsAt ?? '');
      return end >= now + 30 * 60 * 1000 && end <= now + 86400000;
    }).sort((a, b) => Date.parse(a.endsAt!) - Date.parse(b.endsAt!)).slice(0, 12);
  } catch (error) {
    console.error('[Home auction feed]', error instanceof Error ? error.message : error);
    return null;
  }
  if (!items.length) return null;

  return (
      <section className={styles.section} aria-label="Auctions ending soon">
        
        <div className={styles.grid}>
          {items.map((item) => (
            <div key={`${item.providerId}:${item.id}`}>
              <a
                className={`${s.card} ${styles.compactCard}`}
                href={item.url}
                target="_blank"
                rel="sponsored noopener noreferrer"
                aria-label={`View auction: ${item.title}`}
              >
                <div className={`${s.photo} ${styles.auctionPhoto}`}>
                  {item.image && (
                    <img src={item.image} alt={item.title} loading="lazy" />
                  )}
                  <span className={styles.ebayBadge} aria-label="eBay">
                    <span style={{ color: '#E53238' }}>e</span>
                    <span style={{ color: '#0064D2' }}>b</span>
                    <span style={{ color: '#F5AF02' }}>a</span>
                    <span style={{ color: '#86B817' }}>y</span>
                  </span>
                </div>
                <h3 title={item.title}>{item.title}</h3>
                <div className={styles.meta}>
                  <strong>{item.bid ? `${item.currency === 'USD' ? '$' : (item.currency ? item.currency + ' ' : '')}${item.bid}` : 'See auction'}</strong>
                  <span className={s.time}><Clock size={11} aria-hidden="true" /> {remaining(item.endsAt)}</span>
                </div>
              </a>
            </div>
          ))}
        </div>
      </section>
  );
}
