begin;
do $$ begin if to_regclass('public.trademat_partners') is null or to_regclass('public.trademat_exchanges') is null then raise exception 'Apply migration 024_trademats.sql first'; end if; end $$;
alter table public.trademat_partners add column if not exists role text not null default 'employee' check(role in ('manager','employee'));
create table public.trademat_hours(location_id uuid references public.trademat_locations on delete cascade, weekday integer check(weekday between 0 and 6), opens time not null, closes time not null, primary key(location_id,weekday),check(opens<closes));
alter table public.trademat_hours enable row level security;
revoke all on public.trademat_hours from public,anon,authenticated;
grant select on public.trademat_hours to authenticated;
create policy mat_hours_read on public.trademat_hours for select to authenticated using(public.ca_mat_partner(location_id) or exists(select 1 from public.trademat_locations m where m.id=location_id));
create function public.ca_mat_dashboard() returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('locations',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',d.name,'active',m.active,'role',p.role)) from public.trademat_partners p join public.trademat_locations m on m.id=p.location_id join public.directory_locations d on d.id=m.directory_location_id where p.user_id=auth.uid()),'[]'::jsonb),'appointments',coalesce((select jsonb_agg(q order by q.scheduled_at) from (select e.trade_id,e.location_id,e.scheduled_at,e.verified_at,t.status from public.trademat_exchanges e join public.collector_trades t on t.id=e.trade_id where e.agreed_at is not null and public.ca_mat_partner(e.location_id) order by e.scheduled_at desc limit 500) q),'[]'::jsonb)) $$;
create function public.ca_mat_set_hours(m uuid, day integer, opening time, closing time) returns void language plpgsql security definer set search_path='' as $$ begin
if not exists(select 1 from public.trademat_partners where location_id=m and user_id=auth.uid() and role='manager') then raise exception 'Manager access required'; end if;
if day is null or day not between 0 and 6 then raise exception 'Invalid weekday'; end if;
if opening is null and closing is null then delete from public.trademat_hours where location_id=m and weekday=day; else insert into public.trademat_hours values(m,day,opening,closing) on conflict(location_id,weekday) do update set opens=excluded.opens,closes=excluded.closes; end if;
end $$;
revoke all on function public.ca_mat_dashboard(),public.ca_mat_set_hours(uuid,integer,time,time) from public,anon,authenticated;
grant execute on function public.ca_mat_dashboard(),public.ca_mat_set_hours(uuid,integer,time,time) to authenticated;
commit;
