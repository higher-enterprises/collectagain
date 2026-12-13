import Link from 'next/link';
import {dealerAuctionUrl} from '@/lib/pro-commerce';
import type {Auction} from '@/lib/auctions/types';
import styles from './pros.module.css';

export function AuctionFacts({item}:{item:Auction}){
 return <>
   <span>{item.bid&&item.currency?`Current bid ${item.currency === 'USD' ? '$' : (item.currency ? item.currency + ' ' : '')}${item.bid}`:'Current bid on eBay'}</span>
   {item.bidCount!==undefined&&<small>{item.bidCount} {item.bidCount===1?'bid':'bids'}</small>}
   {item.endsAt&&<time dateTime={item.endsAt}>Ends {new Intl.DateTimeFormat('en-US',{
     dateStyle:'medium',timeStyle:'short',timeZone:'America/Los_Angeles',
   }).format(new Date(item.endsAt))} PT</time>}
 </>;
}

export default function DealerAuctionCards({items,slug}:{items:Auction[];slug:string}){
 return <div className={styles.storeGrid}>{items.map(item=><Link className={styles.storeCard} key={item.id} href={dealerAuctionUrl(slug,item.id)}>
   {item.image&&<img src={item.image} alt="" loading="lazy"/>}
   <strong>{item.title}</strong>
   {item.condition&&<small>{item.condition}</small>}
   <AuctionFacts item={item}/>
 </Link>)}</div>;
}
