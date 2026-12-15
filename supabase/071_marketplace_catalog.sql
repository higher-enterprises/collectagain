begin;
create table if not exists public.ca_marketplace_catalog (
    id text primary key,
    product jsonb not null,
    category text generated always as (product->>'category') stored,
    search_vector tsvector generated always as (to_tsvector('simple'::regconfig, coalesce(product->>'searchText',''))) stored
);
create index if not exists ca_marketplace_category_idx on public.ca_marketplace_catalog(category);
create index if not exists ca_marketplace_search_idx on public.ca_marketplace_catalog using gin(search_vector);
create table if not exists public.ca_marketplace_sync_state (id boolean primary key default true check(id), synced_at timestamptz not null);
alter table public.ca_marketplace_catalog enable row level security;
alter table public.ca_marketplace_sync_state enable row level security;
revoke all on public.ca_marketplace_catalog, public.ca_marketplace_sync_state from anon, authenticated;
grant select,insert,update,delete on public.ca_marketplace_catalog, public.ca_marketplace_sync_state to service_role;
create or replace function public.ca_replace_marketplace_catalog(p_products jsonb) returns void language plpgsql security invoker set search_path='' as $$
begin
    perform pg_advisory_xact_lock(71101);
    insert into public.ca_marketplace_catalog(id,product)
    select p->>'id',p from jsonb_array_elements(p_products) p
    on conflict(id) do update set product=excluded.product;
    delete from public.ca_marketplace_catalog c where not exists (select 1 from jsonb_array_elements(p_products) p where p->>'id'=c.id);
    insert into public.ca_marketplace_sync_state(id,synced_at) values(true,now()) on conflict(id) do update set synced_at=excluded.synced_at;
end $$;
revoke all on function public.ca_replace_marketplace_catalog(jsonb) from public,anon,authenticated;
grant execute on function public.ca_replace_marketplace_catalog(jsonb) to service_role;
create table if not exists public.ca_marketplace_preferences (user_id uuid primary key references auth.users(id) on delete cascade, recommendations boolean not null default false);
alter table public.ca_marketplace_preferences enable row level security;
create policy marketplace_preferences_own on public.ca_marketplace_preferences for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,update on public.ca_marketplace_preferences to authenticated;
commit;
