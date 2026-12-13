begin;
create table if not exists public.mercur_business_connections (
 listing_id uuid primary key references public.directory_listings(id),
 seller_id text unique,
 state text not null default 'pending' check(state in ('pending','connected','failed')),
 updated_at timestamptz not null default now()
);
alter table public.mercur_business_connections enable row level security;
revoke all on public.mercur_business_connections from public,anon,authenticated;
grant select,insert,update on public.mercur_business_connections to service_role;
commit;
