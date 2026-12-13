import {notFound} from 'next/navigation';
import MarketplaceDetail from '@/components/marketplace-detail';
import {getDealer} from '@/lib/shopify/dealers';
import {getDetail} from '@/lib/shopify/detail';

export const dynamic='force-dynamic';
export default async function Page({params}: {params:Promise<{slug:string;handle:string}>}){
 const {slug,handle}=await params;
 const dealer=await getDealer(slug);
 if(!dealer)notFound();
 const product=await getDetail(handle,dealer.shop);
 if(!product)notFound();
 return <MarketplaceDetail key={`${slug}:${product.id}`} product={product}
   related={[]} dealer={{slug,name:dealer.listing.name}}/>;
}
