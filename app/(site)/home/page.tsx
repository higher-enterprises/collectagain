import { Suspense } from 'react';
import HomeAuctionsEndingSoon from '@/components/home/home-auctions-ending-soon';
import HomeLatestNews from '@/components/home/home-latest-news';
import SectionShell from '@/components/section-shell';
import HomeRedesign from '@/components/home/home-redesign';
import { categories } from '@/lib/catalog';
import { readMarketplaceIndex } from '@/lib/shopify/marketplace-index';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [result] = await Promise.allSettled([readMarketplaceIndex()]);
  const inventory = result.status === 'fulfilled' ? result.value : [];
  const failed = result.status === 'rejected';

  if (result.status === 'rejected') {
    console.error('[Home marketplace index]', result.reason instanceof Error ? result.reason.message : 'Unknown error');
  }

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
