begin;
create table if not exists public.collector_follows (
 follower_id uuid references public.profiles(id) on delete cascade,
 followed_id uuid references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(follower_id,followed_id), check(follower_id <> followed_id)
);
alter table public.collector_follows enable row level security;
create policy follow_read on public.collector_follows for select using (exists(select 1 from public.profiles p where p.id=followed_id and p.onboarded) and exists(select 1 from public.profiles p where p.id=follower_id and p.onboarded));
create policy follow_insert on public.collector_follows for insert to authenticated with check(follower_id=auth.uid() and exists(select 1 from public.profiles p where p.id=followed_id and p.onboarded));
create policy follow_delete on public.collector_follows for delete to authenticated using(follower_id=auth.uid());
grant select on public.collector_follows to anon, authenticated;
grant insert,delete on public.collector_follows to authenticated;
commit;
