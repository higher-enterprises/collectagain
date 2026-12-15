import {dealerConnection,dealerProductUrl} from '@/lib/shopify/dealers';
import {getDirectoryEvents,getDirectoryListing,getProCommerce} from '@/lib/directory-server';
import {getIndexedProPage} from '@/lib/dealer-inventory';
import {getDealerAuctions} from '@/lib/auctions/dealer';
import ProProfile from '@/components/pro-profile';
import {notFound} from 'next/navigation';

export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const listing=await getDirectoryListing(slug);
 if(!listing)notFound();
 const connection=await dealerConnection(listing.id).catch(()=>{
   console.error('[Pros] Could not load Shopify connection for',listing.slug);
   return undefined;
 });
 const commercePromise=getProCommerce(listing.id);
 const auctionsPromise=commercePromise.then(async commerce=>commerce.ebay?.seller_username
   ?(await getDealerAuctions(commerce.ebay,slug)).items.slice(0,12):[]).catch(()=>null);
 const [events,products,commerce,auctions]=await Promise.all([
   getDirectoryEvents(listing.id),
   getIndexedProPage(listing.id,{limit:12}).then(p=>p.nodes).catch(()=>{
     console.error('[Pros] Could not load Shopify products for',listing.slug);
     return [];
   }),
   commercePromise,auctionsPromise,
 ]);
 return <ProProfile listing={listing} events={events} commerce={commerce} auctions={auctions} shopConnected={Boolean(connection)||products.length>0} products={products}/>;
}
