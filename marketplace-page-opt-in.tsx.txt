import { parseEra } from '@/lib/eras';
import MarketplaceHome from '@/components/marketplace-home';
import { getIndexedDealerInventory } from '@/lib/dealer-inventory';
export const dynamic = 'force-dynamic';
export default async function Marketplace({searchParams}: {searchParams: Promise<{era?: string}>}) {
    const era = parseEra((await searchParams).era);
    try {
        const inventory = await getIndexedDealerInventory();
        return <MarketplaceHome key={era ?? 'all'} initialEra={era} inventory={inventory} failed={false}/>;
    } catch {
        return <MarketplaceHome key={era ?? 'all'} initialEra={era} inventory={[]} failed/>;
    }
}
