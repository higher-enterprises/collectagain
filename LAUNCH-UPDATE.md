# Collect Again launch foundation
Apply supabase/051_launch_membership.sql once in Supabase SQL Editor. Then approve your own account using the verified auth.users UUID:

```sql
select id,email from auth.users order by created_at;
insert into public.ca_memberships(user_id,level) values ('YOUR-VERIFIED-UUID','admin') on conflict(user_id) do update set level=excluded.level;
```

Set COLLECTAGAIN_COMING_SOON=community,tradespace,wallet in Vercel and local environment. Leave CA_ENABLE_ORIGINALS unset: original editorial content is disabled for everyone pending server authorization. Do not enable it on public deployment. Marketplace shows only primary Shopify inventory; publish approved consignments to that Shopify storefront manually. Guest checkout uses existing Shopify cart. Claims require a registered account; review claims manually before granting business management. Existing dealer URLs and APIs remain available and need review before launch. Existing community RPCs, API endpoints and storage policies require a full authorization audit; the client route gate alone is not a security boundary. No live payment, Supabase, eBay or deployment testing performed. Existing local images restored with category-specific substitutes, not new photos. Run npm run typecheck and npm run build before deploying.
