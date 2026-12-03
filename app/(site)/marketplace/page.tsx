import MarketplaceHome from '@/components/marketplace-home';
import { getMarketplaceProducts } from '@/lib/shopify/products';
import type { MarketplaceProduct } from '@/lib/shopify/types';
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export default async function Marketplace() {
    let inventory: MarketplaceProduct[] = [];
    let failed = false;
    try { inventory = await getMarketplaceProducts(); }
    catch (error) { console.error('[Marketplace]', error); failed = true; }
    return <MarketplaceHome inventory={inventory} failed={failed} />;
}
