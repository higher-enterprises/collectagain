import {notFound} from 'next/navigation';
import {parseEra} from '@/lib/eras';
import {providers} from '@/lib/auctions/registry';
import {getMarketplaceProducts} from '@/lib/shopify/products';
import EraPortal from '@/components/era-portal';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{era:string}>}){
 const decade=parseEra((await params).era);if(decade===null)notFound();
 const [auctions,market]=await Promise.allSettled([providers.ebay.search({era:decade,q:'',category:'',min:'',max:'',hours:'',condition:'',country:'',free:false,sort:'ending',page:1}),getMarketplaceProducts()]);
 return <EraPortal key={decade} decade={decade} auctions={auctions.status==='fulfilled'?auctions.value.items:[]} auctionFailed={auctions.status==='rejected'} products={market.status==='fulfilled'?market.value.filter(p=>p.decade===decade):[]} marketFailed={market.status==='rejected'}/>;
}
