import { parseEra } from '@/lib/eras';
import MarketplaceHome from '@/components/marketplace-home';
import { getMarketplaceProducts } from '@/lib/shopify/products';
export const dynamic = 'force-dynamic';
export default async function Marketplace({searchParams}: {searchParams: Promise<{era?: string}>}) {
    const era = parseEra((await searchParams).era);
    try {
        const inventory = await getMarketplaceProducts(AbortSignal.timeout(6000));
        return <MarketplaceHome key={era ?? 'all'} initialEra={era} inventory={inventory} failed={false}/>;
    } catch {
        return <MarketplaceHome key={era ?? 'all'} initialEra={era} inventory={[]} failed/>;
    }
}
