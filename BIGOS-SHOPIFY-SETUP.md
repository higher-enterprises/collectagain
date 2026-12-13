# Big O’s Collectibles test profile

Big O’s specializes in sports cards and sports memorabilia. Merge the included `lib/directory.ts` update to enable both Pros filters. The profile route is `/pros/bigos-collectibles`. Apply the supplied SQL in Supabase after the existing Pros and dealer checkout patches. For manager access, enter your existing Collect Again sign-in email in the SQL before running it, or use **Pros → Claim or list a business** and approve the claim through your normal workflow. The contact email on the profile is independent of your sign-in email.

This seed publishes Big O’s directly. Merge the app files first so the logo asset is available. You can add your location type and hours in **My businesses → Public business location**. The seed adds the verified test handle `1998-sage-silver-robert-traylor-a44-52-400` if there is space. You can manage test products under **Featured Marketplace product handles**.

Set `COLLECT_AGAIN_DEALER_SHOPS` in the Collect Again server environment with this shape. Substitute the actual Big O’s Shopify values locally. Use the verified Storefront token from your Big O’s environment. Keep the token and the order webhook signing secret in the server environment.

```json
{
  "bigos-collectibles": {
    "domain": "bigoscollectibles.myshopify.com",
    "token": "YOUR_BIG_OS_STOREFRONT_TOKEN",
    "webhookSecret": "YOUR_BIG_OS_ORDER_WEBHOOK_SIGNING_SECRET",
    "checkoutHosts": []
  }
}
```

For a private Shopify Storefront token, add `"privateToken": true`. The test checkout returned `bigoscollectibles.myshopify.com`, which is allowed automatically. If Shopify later returns checkout on a custom domain, add its exact hostname to `checkoutHosts`. The Pros website link does not determine either Shopify domain.

Use Big O’s Shopify app with order access to send `orders/create` and `orders/paid` to `https://YOUR_COLLECT_AGAIN_HOST/api/shopify/dealer-orders`. The Collect Again server also needs the server-only Supabase service-role key from the dealer checkout setup. Restart or redeploy after updating the environment. Use a Shopify test order to verify that Big O’s checkout clears only its matching section from Collect Again’s bag.
