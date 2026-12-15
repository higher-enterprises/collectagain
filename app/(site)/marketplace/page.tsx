import { parseEra } from '@/lib/eras';
import MarketplaceHome from '@/components/marketplace-home';
import { readMarketplaceIndex } from '@/lib/shopify/marketplace-index';
export const dynamic = 'force-dynamic';
export default async function Marketplace({searchParams}: {searchParams: Promise<{era?: string}>}) {
    const era = parseEra((await searchParams).era);
    try {
        const inventory = await readMarketplaceIndex();
        return <MarketplaceHome key={era ?? 'all'} initialEra={era} inventory={inventory} failed={false}/>;
    } catch (error) {
        console.error('[Marketplace index]', error instanceof Error ? error.message : 'Unknown error');
        return <MarketplaceHome key={era ?? 'all'} initialEra={era} inventory={[]} failed/>;
    }
}
