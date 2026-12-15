import 'server-only';

import { createClient } from '@supabase/supabase-js';
import type { MarketplaceProduct } from './types';
import { getMarketplaceProducts } from './admin-products';

function db() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
        throw new Error('Marketplace database not configured');
    }

    return createClient(url, key, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });
}

export async function readMarketplaceIndex() {
    const client = db();
    const state = await client
        .from('ca_marketplace_sync_state')
        .select('synced_at')
        .eq('id', true)
        .maybeSingle();

    if (state.error) {
        throw new Error(`Marketplace sync state query failed: ${state.error.message}`);
    }
    if (!state.data) {
        throw new Error('Marketplace index has not been initialized');
    }

    const products: MarketplaceProduct[] = [];
    for (let offset = 0; ; offset += 500) {
        const { data, error } = await client
            .from('ca_marketplace_catalog')
            .select('product')
            .order('id')
            .range(offset, offset + 499);

        if (error) {
            throw new Error(`Marketplace catalog query failed: ${error.message}`);
        }
        products.push(...data.map(row => row.product as MarketplaceProduct));
        if (data.length < 500) break;
    }
    return products;
}

export async function syncMarketplaceIndex() {
    const client = db();
    let products: MarketplaceProduct[];
    try {
        products = await getMarketplaceProducts();
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Shopify retrieval failed: ${message}`);
    }

    const { error } = await client.rpc('ca_replace_marketplace_catalog', {
        p_products: products
    });
    if (error) {
        throw new Error(`Supabase import failed [${error.code}]: ${error.message}`);
    }
    return products.length;
}
