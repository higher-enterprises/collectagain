begin;
create table if not exists public.directory_listings (
 id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null, category text not null,
 city text not null default '', region text not null default '', postal_code text, country text not null default 'US',
 description text not null default '', image_url text not null default '', specialties text[] not null default '{}', services text[] not null default '{}',
 latitude double precision check(latitude between -90 and 90), longitude double precision check(longitude between -180 and 180),
 website_url text check(website_url is null or website_url ~ '^https?://'), email text, featured boolean not null default false,
 is_demo boolean not null default false, online_only boolean not null default false, published boolean not null default false,
 resource_id uuid references ca.resources(id), created_at timestamptz not null default now(), check((latitude is null)=(longitude is null))
);
create table if not exists public.directory_locations(id uuid primary key default gen_random_uuid(), listing_id uuid not null references public.directory_listings on delete cascade, name text, address text, city text, region text, postal_code text, country text default 'US', latitude double precision check(latitude between -90 and 90), longitude double precision check(longitude between -180 and 180), hours jsonb not null default '{}');
create table if not exists public.directory_specialties(listing_id uuid references public.directory_listings on delete cascade, category_slug text references ca.categories(slug), primary key(listing_id,category_slug));
create table if not exists public.directory_events(id uuid primary key default gen_random_uuid(), listing_id uuid not null references public.directory_listings on delete cascade, title text not null, starts_at timestamptz not null, ends_at timestamptz, description text, published boolean not null default false, check(ends_at is null or ends_at>=starts_at));
create index if not exists directory_category_idx on public.directory_listings(category,city) where published;
alter table public.directory_listings enable row level security;
alter table public.directory_locations enable row level security;
alter table public.directory_specialties enable row level security;
alter table public.directory_events enable row level security;
revoke all on public.directory_listings,public.directory_locations,public.directory_specialties,public.directory_events from anon,authenticated;
grant select on public.directory_listings,public.directory_locations,public.directory_specialties,public.directory_events to anon,authenticated;
drop policy if exists directory_public_read on public.directory_listings;
create policy directory_public_read on public.directory_listings for select to anon,authenticated using(published);
drop policy if exists directory_location_read on public.directory_locations;
create policy directory_location_read on public.directory_locations for select to anon,authenticated using(exists(select 1 from public.directory_listings l where l.id=listing_id and l.published));
drop policy if exists directory_specialty_read on public.directory_specialties;
create policy directory_specialty_read on public.directory_specialties for select to anon,authenticated using(exists(select 1 from public.directory_listings l where l.id=listing_id and l.published));
drop policy if exists directory_event_read on public.directory_events;
create policy directory_event_read on public.directory_events for select to anon,authenticated using(published and exists(select 1 from public.directory_listings l where l.id=listing_id and l.published));
commit;
