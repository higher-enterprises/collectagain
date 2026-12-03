begin;
create table public.collector_media_assets (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 provider text not null default 'cloudinary' check (provider = 'cloudinary'),
 public_id text not null unique,
 resource_type text not null default 'image' check(resource_type in ('image','video')),
 format text not null, bytes bigint not null check(bytes > 0),
 width integer, height integer,
 created_at timestamptz not null default now()
);
alter table public.collector_media_assets enable row level security;
-- Only trusted backend writes asset metadata. Existing record RLS governs visibility.
create policy collector_asset_read on public.collector_media_assets for select using (
 owner_id = (select auth.uid()) or
 exists(select 1 from public.profiles p where p.id=owner_id and p.onboarded and ('cloudinary:'||collector_media_assets.id::text) in (p.avatar_url,p.banner_url)) or
 exists(select 1 from public.collections c where c.owner_id=collector_media_assets.owner_id and c.is_public and c.cover_url='cloudinary:'||collector_media_assets.id::text) or
 exists(select 1 from public.collection_items i join public.collections c on c.id=i.collection_id where c.owner_id=collector_media_assets.owner_id and c.is_public and i.image_url='cloudinary:'||collector_media_assets.id::text)
);
revoke all on public.collector_media_assets from anon,authenticated;
grant select on public.collector_media_assets to anon,authenticated;
grant all on public.collector_media_assets to service_role;
create index collector_media_owner_idx on public.collector_media_assets(owner_id);
commit;
