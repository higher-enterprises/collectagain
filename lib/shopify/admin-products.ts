import 'server-only';
import { categories } from '../catalog';
import type { MarketplaceProduct } from './types';

let cachedToken: { domain: string; token: string; expiresAt: number } | undefined;

async function getAdminToken(domain: string): Promise<string> {
    const configured = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN?.trim();
    if (configured && configured !== 'YOUR_ADMIN_ACCESS_TOKEN') return configured;
    if (cachedToken?.domain === domain && cachedToken.expiresAt > Date.now() + 60000) {
        return cachedToken.token;
    }
    const clientId = process.env.SHOPIFY_CLIENT_ID?.trim();
    const clientSecret = process.env.SHOPIFY_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) throw new Error('Shopify client credentials are missing');
    const response = await fetch(`https://${domain}/admin/oauth/access_token`, {
        method: 'POST',
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'client_credentials',
            client_id: clientId,
            client_secret: clientSecret
        })
    });
    if (!response.ok) throw new Error(`Shopify client credentials grant failed: HTTP ${response.status}`);
    const result = await response.json() as { access_token?: string; expires_in?: number };
    if (!result.access_token || typeof result.expires_in !== 'number' || result.expires_in <= 0) {
        throw new Error('Shopify token response is incomplete');
    }
    cachedToken = { domain, token: result.access_token, expiresAt: Date.now() + result.expires_in * 1000 };
    return cachedToken.token;
}

export async function adminFetch<T>(query: string, variables: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
    const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
    const version = process.env.SHOPIFY_API_VERSION?.trim() || '2026-10';
    if (!domain || !/^[a-z0-9-]+\.myshopify\.com$/i.test(domain)) {
        throw new Error('SHOPIFY_STORE_DOMAIN must be a myshopify.com domain');
    }
    const token = await getAdminToken(domain);
    if (!/^\d{4}-\d{2}$/.test(version)) throw new Error('Invalid SHOPIFY_API_VERSION');
    const response = await fetch(`https://${domain}/admin/api/${version}/graphql.json`, {
        method: 'POST',
        cache: 'no-store',
        signal: signal ?? AbortSignal.timeout(20000),
        headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Access-Token': token
        },
        body: JSON.stringify({ query, variables })
    });
    if (!response.ok) throw new Error(`Shopify Admin API HTTP ${response.status}`);
    const result = await response.json();
    if (result.errors?.length) throw new Error(`Shopify Admin GraphQL: ${JSON.stringify(result.errors.map((e: { message: string }) => e.message))}`);
    if (!result.data) throw new Error('Shopify Admin API returned no data');
    return result.data as T;
}

const keys = ['category', 'subcategory', 'year', 'decade', 'era', 'brand', 'manufacturer', 'franchise', 'series', 'set', 'edition', 'item_type', 'condition', 'sport', 'player', 'team', 'grading_company', 'grade', 'game', 'rarity', 'card_number', 'publisher', 'issue', 'character', 'country', 'denomination', 'mint', 'platform', 'genre', 'scale', 'artist', 'label', 'format', 'catalog_number'];
const query = `query MarketplaceProducts($after: String) {
    products(first: 50, after: $after, query: "status:active") {
        pageInfo { hasNextPage endCursor }
        nodes {
            id handle title productType vendor tags totalInventory tracksInventory
            featuredImage { url }
            priceRangeV2 { minVariantPrice { amount currencyCode } }
            metafields(first: 100, namespace: "collectible") { nodes { key value } pageInfo { hasNextPage } }
        }
    }
}`;
type ProductPage = { products: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: {
    id: string; handle: string; title: string; productType: string; vendor: string; tags: string[]; totalInventory: number; tracksInventory: boolean;
    featuredImage: { url: string } | null;
    priceRangeV2: { minVariantPrice: { amount: string; currencyCode: string } };
    metafields: { nodes: { key: string; value: string }[]; pageInfo: { hasNextPage: boolean } };
}[] } };

export async function getMarketplaceProducts(signal?: AbortSignal): Promise<MarketplaceProduct[]> {
    const products: MarketplaceProduct[] = [];
    let after: string | null = null;
    do {
        const data: ProductPage = await adminFetch<ProductPage>(query, { after }, signal);
        for (const p of data.products.nodes) {
            if (p.metafields.pageInfo.hasNextPage) throw new Error(`Too many collectible metafields for ${p.id}`);
            const metadata = Object.fromEntries(p.metafields.nodes.filter(m => keys.includes(m.key)).map(m => [m.key, m.value]));
            const category = categories.find(c => c.toLowerCase() === (metadata.category || p.productType).trim().toLowerCase()) ?? 'Uncategorized';
            const year = /^\d{1,4}$/.test(metadata.year ?? '') ? Number(metadata.year) : null;
            const decade = year !== null ? Math.floor(year / 10) * 10 : /^\d{3,4}s?$/.test(metadata.decade ?? metadata.era ?? '') ? parseInt(metadata.decade ?? metadata.era, 10) : null;
            products.push({ metadata, subcategory: metadata.subcategory || metadata.sport || metadata.game || undefined, id: p.id, handle: p.handle, name: p.title, category, year, decade,
                price: Number(p.priceRangeV2.minVariantPrice.amount), currency: p.priceRangeV2.minVariantPrice.currencyCode,
                image: p.featuredImage?.url ?? null, available: !p.tracksInventory || p.totalInventory > 0,
                searchText: [p.title, p.productType, p.vendor, ...p.tags, ...Object.values(metadata)].join(' ').toLowerCase(),
            });
        }
        const next = data.products.pageInfo;
        if (next.hasNextPage && (!next.endCursor || next.endCursor === after)) throw new Error('Invalid Shopify pagination cursor');
        after = next.hasNextPage ? next.endCursor : null;
    } while (after);
    return products;
}
