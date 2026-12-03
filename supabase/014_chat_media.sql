begin;
create table if not exists public.chat_media_grants (
 asset_id uuid references public.collector_media_assets(id) on delete cascade,
 cid text not null,
 owner_id uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(asset_id,cid)
);
alter table public.chat_media_grants enable row level security;
revoke all on public.chat_media_grants from anon,authenticated;
grant all on public.chat_media_grants to service_role;
commit;
