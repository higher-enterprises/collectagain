begin;
create table if not exists public.ca_dealer_inventory (
 id uuid primary key default gen_random_uuid(), listing_id uuid not null references public.directory_listings(id) on delete cascade,
 source_key text not null, snapshot jsonb not null, for_sale boolean not null default false, tradeable boolean not null default true,
 published boolean not null default false, source_available boolean not null default false, purchase_url text,
 updated_at timestamptz not null default now(), unique(listing_id,source_key)
);
create index if not exists ca_dealer_inventory_public on public.ca_dealer_inventory(listing_id,updated_at desc) where published;
create index if not exists ca_dealer_inventory_search on public.ca_dealer_inventory using gin(to_tsvector('simple',coalesce(snapshot->>'title','') || ' ' || coalesce(snapshot->>'description','') || ' ' || coalesce(snapshot->>'classification','')));
alter table public.ca_dealer_inventory enable row level security;
revoke all on public.ca_dealer_inventory from public,anon,authenticated;
grant select,insert,update,delete on public.ca_dealer_inventory to service_role;
-- Recover existing linked products as drafts; refresh Shopify before publishing.
insert into public.ca_dealer_inventory(listing_id,source_key,snapshot,tradeable)
select listing_id,source_key,snapshot || '{"publication":"draft"}'::jsonb,true from public.ca_commerce_products where product_id is not null
on conflict(listing_id,source_key) do nothing;
create table if not exists public.ca_dealer_trade_requests (
 id uuid primary key default gen_random_uuid(), inventory_id uuid not null references public.ca_dealer_inventory(id), requester_id uuid not null references auth.users(id),
 message text not null check(length(message) between 1 and 2000), created_at timestamptz not null default now(), status text not null default 'requested' check(status in ('requested','withdrawn','declined')),
 unique(inventory_id,requester_id)
);
alter table public.ca_dealer_trade_requests enable row level security;
revoke all on public.ca_dealer_trade_requests from public,anon,authenticated;
grant select,insert,update on public.ca_dealer_trade_requests to service_role;
commit;
