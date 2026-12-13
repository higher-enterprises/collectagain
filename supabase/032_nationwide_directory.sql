begin;
create table if not exists public.directory_import_sources (
 source_key text primary key, listing_id uuid not null references public.directory_listings(id) on delete cascade,
 source_url text not null, website_domain text, fetched_at timestamptz not null default now()
);
alter table public.directory_import_sources enable row level security;
revoke all on public.directory_import_sources from anon,authenticated;
grant all on public.directory_import_sources to service_role;
commit;
