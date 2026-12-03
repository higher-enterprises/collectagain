begin;
create table public.trademat_locations(id uuid primary key default gen_random_uuid(), directory_location_id uuid not null unique references public.directory_locations, active boolean not null default false);
create table public.trademat_partners(location_id uuid references public.trademat_locations, user_id uuid references public.profiles, primary key(location_id,user_id));
create table public.trademat_exchanges(trade_id uuid primary key references public.collector_trades, location_id uuid not null references public.trademat_locations, scheduled_at timestamptz not null, proposed_by uuid not null, reference_code uuid not null default gen_random_uuid(), agreed_at timestamptz, verified_at timestamptz, verified_by uuid);
alter table public.trademat_locations enable row level security;
alter table public.trademat_partners enable row level security;
alter table public.trademat_exchanges enable row level security;
revoke all on public.trademat_locations,public.trademat_partners,public.trademat_exchanges from public,anon,authenticated;
grant select on public.trademat_locations,public.trademat_exchanges to authenticated;
create policy mat_read on public.trademat_locations for select to authenticated using(active and exists(select 1 from public.directory_locations d join public.directory_listings l on l.id=d.listing_id where d.id=directory_location_id and l.published and not l.is_demo));
create function public.ca_mat_partner(m uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.trademat_partners where location_id=m and user_id=auth.uid()) $$;
revoke all on function public.ca_mat_partner(uuid) from public,anon,authenticated;
grant execute on function public.ca_mat_partner(uuid) to authenticated;
create policy mat_exchange_read on public.trademat_exchanges for select to authenticated using(exists(select 1 from public.collector_trades t where t.id=trade_id) or (agreed_at is not null and public.ca_mat_partner(location_id)));
create function public.ca_mat_exchange(tid uuid, action text, loc uuid default null, slot timestamptz default null, ref uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare t public.collector_trades; e public.trademat_exchanges; u uuid:=auth.uid(); other_id uuid;
begin
perform pg_advisory_xact_lock(821001);
select * into t from public.collector_trades where id=tid for update;
select * into e from public.trademat_exchanges where trade_id=tid;
if u is null or t.id is null or t.status<>'accepted' or t.cancel_requested_by is not null then raise exception 'Exchange unavailable'; end if;
if action='verify' then
 if e.agreed_at is null or e.verified_at is not null or ref is distinct from e.reference_code or not public.ca_mat_partner(e.location_id) or u in(t.sender,t.recipient) or now()<e.scheduled_at-interval '30 minutes' then raise exception 'Verification unavailable'; end if;
 update public.trademat_exchanges set verified_at=now(),verified_by=u where trade_id=tid;
 return;
end if;
if u not in(t.sender,t.recipient) then raise exception 'Exchange unavailable'; end if;
other_id:=case when u=t.sender then t.recipient else t.sender end;
if (select count(*) from public.collector_trade_fulfillment where trade_id=tid and method='in_person' and received_at is null)=2 then null; else raise exception 'Both collectors must select in-person exchange before scheduling'; end if;
if e.verified_at is not null then raise exception 'Already verified'; end if;
if action='propose' then
 if slot is null or slot<=now() or slot>now()+interval '90 days' or not exists(select 1 from public.trademat_locations m join public.directory_locations d on d.id=m.directory_location_id join public.directory_listings l on l.id=d.listing_id where m.id=loc and m.active and l.published and not l.is_demo) then raise exception 'Invalid location or time'; end if;
 insert into public.trademat_exchanges(trade_id,location_id,scheduled_at,proposed_by) values(tid,loc,slot,u) on conflict(trade_id) do update set location_id=excluded.location_id,scheduled_at=excluded.scheduled_at,proposed_by=u,agreed_at=null,reference_code=gen_random_uuid();
elsif action='agree' and e.proposed_by=other_id and e.agreed_at is null and e.scheduled_at>now() and ref=e.reference_code and exists(select 1 from public.trademat_locations where id=e.location_id and active) then
 update public.trademat_exchanges set agreed_at=now() where trade_id=tid;
elsif action='cancel' and e.trade_id is not null then delete from public.trademat_exchanges where trade_id=tid;
else raise exception 'Invalid exchange action'; end if;
perform public.ca_notification_emit(other_id,u,'trade_mat_'||action,tid);
end $$;
revoke all on function public.ca_mat_exchange(uuid,text,uuid,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.ca_mat_exchange(uuid,text,uuid,timestamptz,uuid) to authenticated;
-- Prevent method changes or receipt confirmation while a scheduled exchange is unresolved.
create function public.ca_mat_fulfillment_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
if exists(select 1 from public.trademat_exchanges e where e.trade_id=new.trade_id and (new.method<>'in_person' or (new.received_at is not null and e.verified_at is null))) then raise exception 'Cancel the TradeMat appointment before changing method, or obtain partner verification before confirming receipt'; end if;
return new;
end $$;
create trigger mat_fulfillment_guard before insert or update on public.collector_trade_fulfillment for each row execute function public.ca_mat_fulfillment_guard();
commit;
