import { Suspense } from 'react';
import HomeAuctionsEndingSoon from '@/components/home/home-auctions-ending-soon';
import HomeLatestNews from '@/components/home/home-latest-news';
import SectionShell from '@/components/section-shell';
import HomeRedesign from '@/components/home/home-redesign';
import { categories } from '@/lib/catalog';
import { getMarketplaceProducts } from '@/lib/shopify/products';
import { getHomeShopProducts } from '@/lib/shopify/home-products';
export const dynamic = 'force-dynamic';
export default async function Home() {
 const deadline = AbortSignal.timeout(12000);
 const [main, shop] = await Promise.allSettled([getMarketplaceProducts(deadline), getHomeShopProducts()]);
 if (shop.status === 'rejected') console.error('[Home Shopify feed]', shop.reason instanceof Error ? shop.reason.message : 'Unknown error');
 const inventory = main.status === 'fulfilled' ? main.value : shop.status === 'fulfilled' ? shop.value : [];
 const failed = main.status === 'rejected';
 if (main.status === 'rejected') console.error('[Home marketplace feed]', main.reason instanceof Error ? main.reason.message : 'Unknown error');
 return <SectionShell title="Collectible categories" options={categories} placeholder="Search collectibles, sets, players, brands, or stores..." eras><HomeRedesign inventory={inventory} failed={failed} shopProducts={shop.status === 'fulfilled' && shop.value.length ? shop.value : main.status === 'fulfilled' ? main.value.slice(0,12) : []} homeAuctions={<Suspense fallback={null}><HomeAuctionsEndingSoon /></Suspense>} latestNews={<Suspense fallback={null}><HomeLatestNews /></Suspense>}/></SectionShell>;
}
