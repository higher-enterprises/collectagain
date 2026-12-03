# Collect Again v3
Next.js App Router / TypeScript / Tailwind CSS 4. Light editorial design based on Concept A, updated from v2.

## Run locally
Node 22 recommended. Run `npm install`, then `npm run dev`. Open http://localhost:3000.

## Navigation
Browse (`/`, route group `(browse)`), Community (`/community`), Tradespace (`/tradespace`), Marketplace (`/marketplace`), Directory (`/directory`). Calendar is nested at `/community/calendar`. My Collection remains accessible from the account icon. Each primary section has its own layout with contextual sidebar and interior search. Old Social, Calendar and Trademats URLs redirect to the new routes.

Browse and Marketplace retain sample catalog search, categories, decade and year filtering (2025–1900). Tradespace retains the example collector trademat and card selection, and adds sidebar links for personal trading features. Community includes activity, collectors, clubs, discussions, calendar and messages routes. Community and personal trading pages are placeholders; their search controls are not connected to live data.

## Integration next steps
Copy `.env.example` to `.env.local`. Shopify and Supabase helpers are provided but not connected to UI. Replace sample inventory and images with real catalog data. eBay, checkout, authentication, real trades, dealer records and consignment submissions are not connected. Sample prices and photos are illustrative. No actual purchases or registrations are processed.

## v4 header and layout
Use a clean extraction, not an overlay onto earlier versions. The only root homepage is `app/(browse)/page.tsx`, and the only global header is rendered by `app/layout.tsx`. Remove any obsolete local homepage/layout from earlier versions before merging. All sections share a 1920px maximum frame; navigation is centered with icons above labels. Notifications and shopping bag are placeholder routes; messaging remains a scaffold.

## v5 homepage correction
The canonical homepage is now `app/page.tsx`, with its content in `components/browse-page.tsx`. The obsolete `app/(browse)` route group must be removed if upgrading an existing folder. Root layout renders the sole global header and constrains every route to the same 1920px frame. Extract into a new folder, or remove the old route group before copying files. Clear `.next` before restarting.

## v6 collector accounts
1. Run `supabase/001_collectors.sql` in Supabase SQL Editor (new tables only; review conflicts if your project already has these tables).
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL and anon/publishable key. Never use a service role key in the browser.
3. In Authentication > URL Configuration set the site URL and allow `http://localhost:3000/auth/callback` and `http://localhost:3000/reset-password`, plus the equivalent production URLs. Enable email/password and email confirmations. Configure production SMTP before public launch.
4. Run npm install and npm run dev. Visit /register, confirm email, complete onboarding, create a collection and add an item. Test public/private access with a second account and a signed-out browser. Test password recovery.

Auth uses browser Supabase sessions and database RLS, not SSR cookies. No Google OAuth, age gate, shared canonical catalog, multi-image items, or live trades yet. Collection/item deletion removes records but not uploaded files. The sample commerce inventory is unchanged. SQL and full Next build require local testing.
