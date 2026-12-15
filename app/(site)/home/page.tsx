import { Suspense } from 'react';
import HomeAuctionsEndingSoon from '@/components/home/home-auctions-ending-soon';
import HomeLatestNews from '@/components/home/home-latest-news';
import SectionShell from '@/components/section-shell';
import HomeRedesign from '@/components/home/home-redesign';
import { categories } from '@/lib/catalog';
import type { MarketplaceProduct } from '@/lib/shopify/types';
// import { readMarketplaceIndex } from '@/lib/shopify/marketplace-index';

export const dynamic = 'force-dynamic';

export default async function Home() {
  // Marketplace feed temporarily disabled for launch.
  // const inventory = await readMarketplaceIndex();
  const inventory: MarketplaceProduct[] = [];
  const failed = false;

  return (
    <SectionShell
      title="Collectible categories"
      options={categories}
      placeholder="Search collectibles, sets, players, brands, or stores..."
    >
      <HomeRedesign
        inventory={inventory}
        failed={failed}
        shopProducts={inventory.slice(0, 12)}
        homeAuctions={<Suspense fallback={null}><HomeAuctionsEndingSoon /></Suspense>}
        latestNews={<Suspense fallback={null}><HomeLatestNews /></Suspense>}
      />
    </SectionShell>
  );
}
