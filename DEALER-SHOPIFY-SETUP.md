# Dealer-managed Shopify connections

Apply `supabase/037_dealer_shopify_connections.sql` after migration 036. Merge the remaining files into the Collect Again project and rebuild. This patch uses the existing server-only `SUPABASE_SERVICE_ROLE_KEY` for reading saved connections on the server.

Sign in to Collect Again as an approved manager for the location. Open **Pros → My Businesses**, choose **Big O’s Collectibles**, and open **Shopify store**. Enter `bigoscollectibles.myshopify.com` and the store’s existing Storefront token. Select **Private Storefront token** only if Shopify issued a private token. Save and open `/pros/bigos-collectibles` to see up to 20 published products. Each location’s connection is saved independently.

Enter the order webhook signing secret when configuring `orders/create` and `orders/paid` to post to the existing `/api/shopify/dealer-orders` endpoint. A custom checkout hostname is needed only when Shopify returns checkout on that hostname.

Existing dealer connections previously configured in `COLLECT_AGAIN_DEALER_SHOPS` must be entered in My Businesses. Coordinate that step with deployment since updated code reads the saved location records. Once the location connections have been saved, remove the old variable. The Collect Again store’s own Shopify configuration is separate.
