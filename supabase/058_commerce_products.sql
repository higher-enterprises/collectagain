create table if not exists public.ca_commerce_products (
 listing_id uuid not null references public.directory_listings(id),
 source_key text not null, product_id text unique, snapshot jsonb not null,
 updated_at timestamptz not null default now(), primary key(listing_id,source_key)
);
alter table public.ca_commerce_products enable row level security;
revoke all on public.ca_commerce_products from public,anon,authenticated;
grant select,insert,update on public.ca_commerce_products to service_role;
