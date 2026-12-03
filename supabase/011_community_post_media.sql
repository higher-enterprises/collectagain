begin;
create table if not exists public.community_post_details (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
 stream_id text unique, body text not null default '', link text, published boolean not null default false,
 created_at timestamptz not null default now(), deleted boolean not null default false
);
create table if not exists public.community_post_images (
 post_id uuid references public.community_post_details(id) on delete cascade,
 asset_id uuid references public.collector_media_assets(id) on delete cascade,
 primary key(post_id,asset_id)
);
create table if not exists public.community_post_comments (
 id uuid primary key default gen_random_uuid(), post_id uuid not null references public.community_post_details(id) on delete cascade,
 owner_id uuid not null references public.profiles(id) on delete cascade, body text not null check(char_length(body) between 1 and 1000), created_at timestamptz not null default now()
);
create table if not exists public.community_post_likes (
 post_id uuid references public.community_post_details(id) on delete cascade, owner_id uuid references public.profiles(id) on delete cascade, primary key(post_id,owner_id)
);
alter table public.community_post_details enable row level security;
alter table public.community_post_images enable row level security;
alter table public.community_post_comments enable row level security;
alter table public.community_post_likes enable row level security;
create policy post_details_read on public.community_post_details for select using ((published and not deleted) or owner_id=auth.uid());
create policy post_images_read on public.community_post_images for select using (exists(select 1 from public.community_post_details p where p.id=post_id and p.published and not p.deleted));
create policy post_comments_read on public.community_post_comments for select using (exists(select 1 from public.community_post_details p where p.id=post_id and p.published and not p.deleted));
create policy post_likes_read on public.community_post_likes for select using (exists(select 1 from public.community_post_details p where p.id=post_id and p.published and not p.deleted));
create policy post_asset_read on public.collector_media_assets for select using (exists(select 1 from public.community_post_images i join public.community_post_details p on p.id=i.post_id where i.asset_id=collector_media_assets.id and p.published and not p.deleted));
revoke all on public.community_post_details,public.community_post_images,public.community_post_comments,public.community_post_likes from anon,authenticated;
grant select on public.community_post_details,public.community_post_images,public.community_post_comments,public.community_post_likes to authenticated;
grant all on public.community_post_details,public.community_post_images,public.community_post_comments,public.community_post_likes to service_role;
commit;
