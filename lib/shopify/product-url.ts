import type { MarketplaceProduct } from './types';
export function categorySlug(category: string) {
    return category.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'collectibles';
}
export function marketplaceProductUrl(product: MarketplaceProduct) {
    return `/marketplace/${categorySlug(product.category)}/${encodeURIComponent(product.handle ?? '')}`;
}
