begin;
create table if not exists public.ca_memberships (
    user_id uuid primary key references auth.users(id) on delete cascade,
    level text not null check (level in ('member','admin')),
    approved_at timestamptz not null default now()
);
alter table public.ca_memberships enable row level security;
revoke all on public.ca_memberships from public, anon, authenticated;
create or replace function public.ca_membership_level() returns text
language sql stable security definer set search_path = '' as $$
    select case when auth.uid() is null then 'visitor' else coalesce((select level from public.ca_memberships where user_id=auth.uid()), 'registered') end;
$$;
revoke all on function public.ca_membership_level() from public;
grant execute on function public.ca_membership_level() to authenticated;
-- Preserve existing ownership policies while restricting collection access to approved members.
create policy ca_launch_member_profiles on public.profiles as restrictive for select to anon,authenticated
using (id=auth.uid() or public.ca_membership_level() in ('member','admin'));
create policy ca_launch_member_collections on public.collections as restrictive for all to anon,authenticated
using (public.ca_membership_level() in ('member','admin')) with check (public.ca_membership_level() in ('member','admin'));
create policy ca_launch_member_items on public.collection_items as restrictive for all to anon,authenticated
using (public.ca_membership_level() in ('member','admin')) with check (public.ca_membership_level() in ('member','admin'));
-- Anonymous callers must be able to evaluate restrictive policies without a permission error.
grant execute on function public.ca_membership_level() to anon;
commit;
