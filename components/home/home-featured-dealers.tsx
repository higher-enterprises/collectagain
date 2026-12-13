import Link from 'next/link';
import { getDirectoryListing } from '@/lib/directory-server';
import { dealerStoreUrl } from '@/lib/pro-commerce';
import HomeUnfiltered from './home-unfiltered';
import s from './home-collection-opportunities.module.css';
// Fixed advertising inventory: assign a dealer slug to each position independently.
const slots = ['bigos-collectibles', 'bigos-collectibles', 'bigos-collectibles', 'bigos-collectibles', 'bigos-collectibles', 'bigos-collectibles'] as const;
export default async function HomeFeaturedDealers(){
 const dealer = await getDirectoryListing('bigos-collectibles').catch(()=>null);
 const logo = dealer?.image_url && !dealer.image_url.startsWith('/images/directory/') ? dealer.image_url : null;
 return <HomeUnfiltered><section className={s.dealers} aria-labelledby="featured-dealers-title"><h2 id="featured-dealers-title">Featured Pros</h2><div className={s.slots}>{slots.map((slug,i)=>slug ? <Link key={i} className={s.dealer} href={dealerStoreUrl(slug)} aria-label="Shop Big O’s Collectibles">{logo ? <img src={logo} alt="Big O’s Collectibles"/> : <strong>Big O’s Collectibles</strong>}</Link> : <div key={i} className={s.vacant} aria-label={`Unassigned advertising position ${i+1}`}/>)}</div></section></HomeUnfiltered>;
}
