begin;
alter table public.collector_trades drop constraint collector_trades_status_check;
alter table public.collector_trades add constraint collector_trades_status_check check(status in ('pending','accepted','declined','withdrawn','cancelled','expired'));
alter table public.collector_trades add column revision integer not null default 1, add column expires_at timestamptz not null default (now()+interval '7 days'), add column cancel_requested_by uuid;
create table public.collector_trade_events(id uuid primary key default gen_random_uuid(), trade_id uuid not null references public.collector_trades on delete cascade, actor_id uuid not null, kind text not null, detail jsonb not null default '{}', created_at timestamptz not null default now());
alter table public.collector_trade_events enable row level security;
revoke all on public.collector_trade_events from public,anon,authenticated;
grant select on public.collector_trade_events to authenticated;
create policy trade_event_read on public.collector_trade_events for select to authenticated using(exists(select 1 from public.collector_trades t where t.id=trade_id));
-- Retire the old response RPC: acceptance must identify the exact revision.
drop function public.ca_trade_respond(uuid,text);
create function public.ca_trade_negotiate(p_trade uuid,p_revision integer,p_action text,p_give uuid[] default null,p_receive uuid[] default null,p_note text default '') returns void language plpgsql security definer set search_path='' as $$
declare t public.collector_trades; u uuid:=auth.uid(); other_id uuid; n integer; snapshot jsonb;
begin
 perform pg_advisory_xact_lock(821001);
 select * into t from public.collector_trades where id=p_trade for update;
 if u is null or t.id is null or u not in(t.sender,t.recipient) or t.revision<>p_revision then raise exception 'Trade changed or unavailable; refresh'; end if;
 other_id:=case when u=t.sender then t.recipient else t.sender end;
 if p_action='expire' and t.status='pending' and t.expires_at<=now() then
 update public.collector_trades set status='expired',updated_at=now() where id=t.id;
 elsif p_action='message' and t.status in ('pending','accepted') then
 if length(trim(coalesce(p_note,''))) not between 1 and 2000 then raise exception 'Enter 1–2000 characters'; end if;
 elsif t.status='pending' and t.expires_at>now() and p_action='counter' and u=t.recipient then
 if coalesce(cardinality(p_give),0) not between 1 and 20 or coalesce(cardinality(p_receive),0) not between 1 and 20 then raise exception 'Select 1–20 items per side'; end if;
 select jsonb_build_object('sender',t.sender,'recipient',t.recipient,'revision',t.revision,'note',t.note,'items',jsonb_agg(to_jsonb(x))) into snapshot from public.collector_trade_items x where x.trade_id=t.id;
 delete from public.collector_trade_items where trade_id=t.id;
 insert into public.collector_trade_items select t.id,i.id,c.owner_id,i.name from public.collection_items i join public.collections c on c.id=i.collection_id where (i.id=any(p_give) and c.owner_id=u) or (i.id=any(p_receive) and c.owner_id=other_id);
 get diagnostics n=row_count;
 if n<>cardinality(p_give)+cardinality(p_receive) then raise exception 'Invalid or duplicate items'; end if;
 perform public.ca_trade_validate(t.id);
 update public.collector_trades set sender=u,recipient=other_id,revision=revision+1,note=coalesce(p_note,''),expires_at=now()+interval '7 days',updated_at=now() where id=t.id;
 elsif t.status='pending' and t.expires_at>now() and ((u=t.recipient and p_action in ('accepted','declined')) or (u=t.sender and p_action='withdrawn')) then
 if p_action='accepted' then perform public.ca_trade_validate(t.id); insert into public.collector_trade_reservations select item_id,t.id from public.collector_trade_items where trade_id=t.id; end if;
 update public.collector_trades set status=p_action,updated_at=now() where id=t.id;
 elsif t.status='accepted' and p_action='request_cancel' and t.cancel_requested_by is null then
 update public.collector_trades set cancel_requested_by=u,updated_at=now() where id=t.id;
 elsif t.status='accepted' and p_action='retract_cancel' and t.cancel_requested_by=u then
 update public.collector_trades set cancel_requested_by=null,updated_at=now() where id=t.id;
 elsif t.status='accepted' and p_action='confirm_cancel' and t.cancel_requested_by=other_id then
 delete from public.collector_trade_reservations where trade_id=t.id;
 update public.collector_trades set status='cancelled',cancel_requested_by=null,updated_at=now() where id=t.id;
 else raise exception 'Trade action not permitted'; end if;
 insert into public.collector_trade_events(trade_id,actor_id,kind,detail) values(t.id,u,p_action,case when p_action='counter' then snapshot when p_action='message' then jsonb_build_object('text',trim(p_note)) else '{}'::jsonb end);
 if p_action<>'message' then perform public.ca_notification_emit(other_id,u,'trade_'||p_action,t.id); end if;
end $$;
revoke all on function public.ca_trade_negotiate(uuid,integer,text,uuid[],uuid[],text) from public,anon,authenticated;
grant execute on function public.ca_trade_negotiate(uuid,integer,text,uuid[],uuid[],text) to authenticated;
commit;
