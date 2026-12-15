begin;
alter table public.mercur_business_connections add column if not exists fulfillment_set_id text, add column if not exists service_zone_id text, add column if not exists fulfillment_provider_id text;
create table if not exists public.ca_shipping_rate_drafts (
 id uuid primary key default gen_random_uuid(), listing_id uuid not null references public.directory_listings(id) on delete cascade,
 name text not null check (length(name) between 1 and 100), amount_cents integer not null check(amount_cents between 0 and 1000000), created_at timestamptz not null default now()
);
alter table public.ca_shipping_rate_drafts enable row level security;
revoke all on public.ca_shipping_rate_drafts from public, anon, authenticated;
grant select,insert,update,delete on public.ca_shipping_rate_drafts to service_role;
commit;
