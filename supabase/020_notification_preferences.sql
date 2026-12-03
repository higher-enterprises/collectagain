begin;
create table public.collector_notification_preferences (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 follows boolean not null default true,
 interactions boolean not null default true,
 clubs boolean not null default true
);
alter table public.collector_notification_preferences enable row level security;
revoke all on public.collector_notification_preferences from anon, authenticated;
grant select,insert,update on public.collector_notification_preferences to authenticated;
create policy own_preferences on public.collector_notification_preferences for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create or replace function public.ca_notification_emit(r uuid,a uuid,k text,s uuid,c uuid default null) returns void language sql security definer set search_path='' as $$
 insert into public.collector_notifications(recipient_id,actor_id,kind,subject_id,club_id)
 select r,a,k,s,c where r is not null and r is distinct from a and coalesce((select case when k='follow' then follows when k like 'club_%' then clubs else interactions end from public.collector_notification_preferences where user_id=r),true)
 on conflict do nothing;
$$;
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='collector_notifications') then
 alter publication supabase_realtime add table public.collector_notifications;
 end if;
end $$;
commit;
