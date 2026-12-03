-- Run once in a new schema; inspect existing tables before running.
begin;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 first_name text not null default '', last_name text not null default '',
 username text unique check (username ~ '^[a-z0-9_]{3,30}$'), bio text not null default '',
 avatar_url text, banner_url text, interests text[] not null default '{}', onboarded boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.collections (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 150), description text not null default '', cover_url text,
 is_public boolean not null default false, created_at timestamptz not null default now()
);
create table public.collection_items (
 id uuid primary key default gen_random_uuid(), collection_id uuid not null references public.collections(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 200), category text not null, year integer check(year between 1 and 2100),
 manufacturer text, condition text, grade text, description text, image_url text,
 availability text not null default 'collection' check(availability in ('collection','trade','sale')),
 created_at timestamptz not null default now()
);
create index collections_owner_idx on public.collections(owner_id);
create index collection_items_collection_idx on public.collection_items(collection_id);
create function public.ca_new_collector() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles(id,first_name,last_name) values(new.id,coalesce(new.raw_user_meta_data->>'first_name',''),coalesce(new.raw_user_meta_data->>'last_name','')) on conflict(id) do nothing; return new; end; $$;
create trigger ca_new_collector after insert on auth.users for each row execute function public.ca_new_collector();
insert into public.profiles(id,first_name,last_name) select id,coalesce(raw_user_meta_data->>'first_name',''),coalesce(raw_user_meta_data->>'last_name','') from auth.users on conflict(id) do nothing;
alter table public.profiles enable row level security;
alter table public.collections enable row level security;
alter table public.collection_items enable row level security;
create policy profile_read on public.profiles for select using (onboarded or id=(select auth.uid()));
create policy profile_update on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy collection_read on public.collections for select using(is_public or owner_id=(select auth.uid()));
create policy collection_write on public.collections for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy item_read on public.collection_items for select using(exists(select 1 from public.collections c where c.id=public.collection_items.collection_id and (c.is_public or c.owner_id=(select auth.uid()))));
create policy item_write on public.collection_items for all to authenticated using(exists(select 1 from public.collections c where c.id=public.collection_items.collection_id and c.owner_id=(select auth.uid()))) with check(exists(select 1 from public.collections c where c.id=public.collection_items.collection_id and c.owner_id=(select auth.uid())));
grant select on public.profiles,public.collections,public.collection_items to anon,authenticated;
grant update on public.profiles to authenticated;
grant insert,update,delete on public.collections,public.collection_items to authenticated;
-- Private media bucket; signed URLs are issued only for readable records or the owner.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('collector-media','collector-media',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy ca_media_read on storage.objects for select using(bucket_id='collector-media' and ((storage.foldername(storage.objects.name))[1]=(select auth.uid())::text or exists(select 1 from public.profiles p where p.onboarded and (storage.foldername(storage.objects.name))[1]=p.id::text and (p.avatar_url=storage.objects.name or p.banner_url=storage.objects.name)) or exists(select 1 from public.collections c where c.is_public and (storage.foldername(storage.objects.name))[1]=c.owner_id::text and c.cover_url=storage.objects.name) or exists(select 1 from public.collection_items i join public.collections c on c.id=i.collection_id where c.is_public and (storage.foldername(storage.objects.name))[1]=c.owner_id::text and i.image_url=storage.objects.name)));
create policy ca_media_insert on storage.objects for insert to authenticated with check(bucket_id='collector-media' and (storage.foldername(storage.objects.name))[1]=(select auth.uid())::text);
commit;
