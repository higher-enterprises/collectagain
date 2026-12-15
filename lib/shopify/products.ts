import { shopifyFetch } from '../shopify';
import { categories } from '../catalog';
import type { MarketplaceProduct } from './types';

const keys = ['category', 'subcategory', 'year', 'decade', 'era', 'brand', 'manufacturer', 'franchise', 'series', 'set', 'edition', 'item_type', 'condition', 'sport', 'player', 'team', 'grading_company', 'grade', 'game', 'rarity', 'card_number', 'publisher', 'issue', 'character', 'country', 'denomination', 'mint', 'platform', 'genre', 'scale', 'artist', 'label', 'format', 'catalog_number'];
const query = `query MarketplaceProducts($after: String, $identifiers: [HasMetafieldsIdentifier!]!) {
    products(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
            id handle title productType vendor tags availableForSale
            featuredImage { url }
            priceRange { minVariantPrice { amount currencyCode } }
            metafields(identifiers: $identifiers) { key value }
        }
    }
}`;
type ProductPage = { products: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: {
    id: string; handle: string; title: string; productType: string; vendor: string; tags: string[]; availableForSale: boolean;
    featuredImage: { url: string } | null;
    priceRange: { minVariantPrice: { amount: string; currencyCode: string } };
    metafields: ({ key: string; value: string } | null)[];
}[] } };

export async function getMarketplaceProducts(signal?: AbortSignal): Promise<MarketplaceProduct[]> {
    const products: MarketplaceProduct[] = [];
    let after: string | null = null;
    do {
        const data: ProductPage = await shopifyFetch<ProductPage>(query, {
            after, identifiers: keys.map(key => ({ namespace: 'collectible', key })),
        }, undefined, undefined, signal);
        for (const p of data.products.nodes) {
            const metadata = Object.fromEntries(p.metafields.flatMap(m => m ? [[m.key, m.value]] : []));
            const category = categories.find(c => c.toLowerCase() === (metadata.category || p.productType).trim().toLowerCase()) ?? 'Uncategorized';
            const year = /^\d{1,4}$/.test(metadata.year ?? '') ? Number(metadata.year) : null;
            const decade = year !== null ? Math.floor(year / 10) * 10 : /^\d{3,4}s?$/.test(metadata.decade ?? metadata.era ?? '') ? parseInt(metadata.decade ?? metadata.era, 10) : null;
            products.push({ metadata, subcategory: metadata.subcategory || metadata.sport || metadata.game || undefined, id: p.id, handle: p.handle, name: p.title, category, year, decade,
                price: Number(p.priceRange.minVariantPrice.amount), currency: p.priceRange.minVariantPrice.currencyCode,
                image: p.featuredImage?.url ?? null, available: p.availableForSale,
                searchText: [p.title, p.productType, p.vendor, ...p.tags, ...Object.values(metadata)].join(' ').toLowerCase(),
            });
        }
        const next = data.products.pageInfo;
        if (next.hasNextPage && (!next.endCursor || next.endCursor === after)) throw new Error('Invalid Shopify pagination cursor');
        after = next.hasNextPage ? next.endCursor : null;
    } while (after);
    return products;
}
