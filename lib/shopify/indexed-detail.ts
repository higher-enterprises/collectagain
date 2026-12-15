import 'server-only';
import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { adminFetch } from './admin-products';
import type { Detail } from './detail';
import type { MarketplaceProduct } from './types';
function db() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Marketplace database not configured');
    return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
export const findIndexedProduct = cache(async (handle: string) => {
    const { data, error } = await db().from('ca_marketplace_catalog').select('product').eq('product->>handle', handle).maybeSingle();
    if (error) throw error;
    return data ? data.product as MarketplaceProduct : null;
});
export async function relatedIndexedProducts(product: MarketplaceProduct) {
    const { data, error } = await db().from('ca_marketplace_catalog').select('product').eq('category', product.category).neq('id', product.id).limit(12);
    if (error) throw error;
    return (data ?? []).map(row => row.product as MarketplaceProduct);
}
export async function loadIndexedDetail(product: MarketplaceProduct): Promise<Detail | null> {
    type Raw = { id: string; handle: string; title: string; description: string; vendor: string; productType: string; status: string; images: Detail['images']; variants: { nodes: { id: string; title: string; inventoryQuantity: number; inventoryPolicy: string; inventoryItem: { tracked: boolean }; price: string }[] } };
    const result = await adminFetch<{ product: Raw | null }>(`query ProductDetail($id: ID!) {
        product(id: $id) {
            id handle title description vendor productType status
            images(first: 30) { nodes { url altText } }
            variants(first: 100) { nodes { id title inventoryQuantity inventoryPolicy inventoryItem { tracked } price } }
        }
    }`, { id: product.id });
    const raw = result.product;
    if (!raw || raw.status !== 'ACTIVE') return null;
    const variants = raw.variants.nodes.map(v => ({ id: v.id, title: v.title, availableForSale: !v.inventoryItem.tracked || v.inventoryPolicy === "CONTINUE" || v.inventoryQuantity > 0, price: { amount: v.price, currencyCode: product.currency } }));
    return { ...raw, variants: { nodes: variants }, availableForSale: variants.some(v => v.availableForSale), metadata: product.metadata ?? {}, category: product.category };
}
