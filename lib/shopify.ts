import 'server-only';

export async function shopifyFetch<T>(
    query: string,
    variables: Record<string, unknown> = {}
): Promise<T> {

    const domain = process.env.SHOPIFY_STORE_DOMAIN
        ?.trim()
        .replace(/^https?:\/\//, '')
        .replace(/\/$/, '');

    const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim();

    const version = process.env.SHOPIFY_API_VERSION || '2026-10';

    if (!domain || !token) {
        throw new Error('Shopify is not configured');
    }

    const endpoint = `https://${domain}/api/${version}/graphql.json`;

    console.log('[Shopify] Request:', endpoint);

    const response = await fetch(endpoint, {
        method: 'POST',
        cache: 'no-store',
        headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Storefront-Access-Token': token
        },
        body: JSON.stringify({
            query,
            variables
        })
    });

    const json = await response.json();

    console.log('[Shopify] HTTP status:', response.status);

    if (!response.ok || json.errors?.length) {
        throw new Error(
            `Shopify API error: ${JSON.stringify(json.errors || json)}`
        );
    }

    return json.data as T;
}