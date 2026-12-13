import Link from 'next/link';
import type { Auction } from '@/lib/auctions/types';
import s from '@/app/(site)/auctions/auctions.module.css';

export default function AuctionCard({ item, store }: {
  item: Auction;
  store?: { slug: string; name: string };
}) {
  const end = item.endsAt ? Date.parse(item.endsAt) : NaN;
  const mins = Math.ceil((end - Date.now()) / 60000);
  const remaining = !Number.isFinite(mins) ? 'End time unavailable'
    : mins <= 0 ? 'Ended'
    : mins >= 1440 ? `${Math.floor(mins / 1440)}d ${Math.floor(mins % 1440 / 60)}h left`
    : `${Math.floor(mins / 60)}h ${mins % 60}m left`;

  return (
    <article className={s.card}>
      <div className={s.photo}>
        {item.image && <img src={item.image} alt={item.title} loading="lazy" />}
        <span className={s.provider}>{item.providerName}</span>
      </div>
      <h3>{item.title}</h3>
      {store && <Link href={`/marketplace/stores/${encodeURIComponent(store.slug)}?tab=auctions`}>{store.name}</Link>}
      <small>{item.category}{item.condition ? ' · ' + item.condition : ''}</small>
      <div className={s.bid}>
        <small>Current bid</small>
        <strong>{item.bid ? `${item.currency === 'USD' ? '$' : (item.currency ? item.currency + ' ' : '')}${item.bid}` : 'See auction'}</strong>
        <small>{item.bidCount !== undefined ? `${item.bidCount} bids` : ''}</small>
      </div>
      <span className={s.time}>{remaining}</span>
      {item.location && <small>{item.location}</small>}
      <a className={s.bidButton} href={item.url} target="_blank" rel="sponsored noopener noreferrer">Bid on {item.providerName} ↗</a>
    </article>
  );
}
