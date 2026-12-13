# Pros commerce

Run `supabase/038_pro_commerce.sql` in the Collect Again Supabase SQL Editor after migrations through 037. Merge the rest of this patch into the application and restart Next.js.

In **Pros → My Businesses**, select the location. **Shopify store** uses the location’s saved Shopify connection. **Auctions** takes an eBay seller username and one eBay category. The optional eBay Store URL is displayed only on the public Pros profile. The auctions use the Collect Again eBay application credentials and campaign already configured for the Auctions page.

**Trademats & Want List** lets the manager add, edit, publish, or hide entries. Each Want List entry accepts Buy, Trade, or Buy or trade. Offered items from a collector’s collection and the original dealer request appear in the business inquiry. The existing inquiry workflow handles the conversation and offers.

Open the public Pros profile or go directly to `/marketplace/stores/bigos-collectibles`. The Pros profile previews up to 12 Shopify products. The dealer storefront shows the searchable, paginated Shopify catalog. The dealer's eBay auctions appear in its Auctions tab when configured. eBay bids happen on the individual eBay listing.
