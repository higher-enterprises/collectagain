import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getDirectoryListing,getProCommerce} from '@/lib/directory-server';
import {getEbayDealerAuction} from '@/lib/auctions/ebay';
import {dealerAuctionReference} from '@/lib/auctions/dealer';
import {dealerAuctionsUrl} from '@/lib/pro-commerce';
import {AuctionFacts} from '@/components/dealer-auction-cards';
import styles from '@/components/pros.module.css';

export const dynamic='force-dynamic';

export default async function AuctionPage({params}:{params:Promise<{slug:string;itemId:string}>}){
 const {slug,itemId}=await params;
 const listing=await getDirectoryListing(slug);
 if(!listing)notFound();
 const {ebay}=await getProCommerce(listing.id);
 if(!ebay?.seller_username)notFound();
 const item=await getEbayDealerAuction(itemId,ebay.seller_username,dealerAuctionReference(slug)).catch(()=>undefined);
 if(item===null)notFound();
 return <main className={styles.page}>
   <Link className={styles.back} href={dealerAuctionsUrl(slug)}>← {listing.name} auctions</Link>
   <article className={`${styles.panel} ${styles.auctionDetail}`}>
     {item?.image&&<img src={item.image} alt={item.title}/>}
     <div className={styles.stack}>
       <h1>{item?.title??'Auction temporarily unavailable'}</h1>
       <Link href={`/pros/${encodeURIComponent(slug)}`}>{listing.name}</Link>
       {item&&<>
         {item.condition&&<p>{item.condition}</p>}
         <AuctionFacts item={item}/>
         <div><a className={styles.button} href={item.url} target="_blank" rel="sponsored noopener noreferrer">Bid on eBay</a></div>
       </>}
     </div>
   </article>
 </main>;
}
