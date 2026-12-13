# Connect Big O’s Collectibles

Apply `supabase/036_dealer_shopping_bag.sql` after migration 035. Merge this patch into the Collect Again project.

## Configure the Collect Again deployment

Use the exact existing Big O’s Pros slug as the key. Copy this as the **value** of the server environment variable `COLLECT_AGAIN_DEALER_SHOPS` and replace the sample values in your deployment environment:

```json
{
  "bigos-pros-slug": {
    "domain": "your-bigos-store.myshopify.com",
    "token": "YOUR_BIG_OS_STOREFRONT_ACCESS_TOKEN",
    "webhookSecret": "YOUR_SHOPIFY_APP_WEBHOOK_SIGNING_SECRET",
    "checkoutHosts": ["your-bigos-checkout-domain.example"]
  }
}
```

The Shopify store domain is automatically allowed for checkout. Keep any custom checkout hostname Shopify returns in `checkoutHosts`, as a hostname without a scheme or path. If you use a private Storefront token, set `"privateToken": true`. The webhook signing secret belongs to the Shopify app or webhook subscription used for order delivery. It is separate from the Storefront access token. Keep both server-side, and keep the existing Collect Again Shopify variables for its own inventory.

The deployment needs its existing `NEXT_PUBLIC_SUPABASE_URL` and a server-only `SUPABASE_SERVICE_ROLE_KEY` for cart reconciliation. The buyer’s browser stores an opaque bag cookie. Shopify cart IDs and secrets stay server-side.

## Configure Shopify order delivery

In the Shopify app installed on Big O’s store, subscribe to `orders/create` and `orders/paid` at:

```text
https://YOUR-COLLECT-AGAIN-HOST/api/shopify/dealer-orders
```

The app needs order access (`read_orders`) and standard signed HTTPS webhook delivery. If you limit the webhook payload, include `admin_graphql_api_id` or `id`, `note_attributes`, and `financial_status`. The cart reference comes from `note_attributes`. See [Shopify webhook subscription setup](https://shopify.dev/docs/apps/build/webhooks/get-started?deliveryMethod=https).

## Publish and verify

1. In Big O’s **My businesses** profile settings, save a small list of valid Big O’s Shopify product handles. Publish those products to the Shopify sales channel available to the selected Storefront token. Save the required public location details so that the Pros listing is visible.
2. Open one featured product on Big O’s Pros page. Confirm the product detail and variant selection stay on Collect Again.
3. Add a Big O’s item and a Collect Again item. Checkout with Big O’s in Shopify’s test flow. Confirm the order webhook arrives successfully.
4. Reopen or refocus the bag. Only the ordered Big O’s cart should clear. The Collect Again cart and any newer dealer cart should still be present. Walk away from a separate checkout before placing an order to verify it can be resumed.

Dealer bag sections are browser-scoped. Opening checkout leaves that cart available to resume and gives subsequent additions a fresh cart for that dealer. Reconciliation involves cart and order references and payment status. Product fulfillment happens in the dealer’s Shopify store.
