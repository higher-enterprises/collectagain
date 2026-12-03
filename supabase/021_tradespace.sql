begin;
create table public.collector_trades(id uuid primary key default gen_random_uuid(), sender uuid not null references public.profiles, recipient uuid not null references public.profiles, status text not null default 'pending' check(status in ('pending','accepted','declined','withdrawn')), note text not null default '' check(length(note)<=1000), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(sender<>recipient));
create table public.collector_trade_items(trade_id uuid references public.collector_trades on delete cascade, item_id uuid not null, owner_id uuid not null, name text not null, primary key(trade_id,item_id));
create table public.collector_trade_reservations(item_id uuid primary key references public.collection_items on delete restrict, trade_id uuid not null references public.collector_trades on delete restrict);
alter table public.collector_trades enable row level security;
alter table public.collector_trade_items enable row level security;
alter table public.collector_trade_reservations enable row level security;
revoke all on public.collector_trades,public.collector_trade_items,public.collector_trade_reservations from public,anon,authenticated;
grant select on public.collector_trades,public.collector_trade_items to authenticated;
create policy trade_read on public.collector_trades for select to authenticated using(auth.uid() in (sender,recipient));
create policy trade_items_read on public.collector_trade_items for select to authenticated using(exists(select 1 from public.collector_trades t where t.id=trade_id));
-- Serialize inventory changes and trade acceptance, including collection visibility changes.
create function public.ca_trade_inventory_guard() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(821001);
 if tg_table_name='collection_items' then
 if exists(select 1 from public.collector_trade_reservations where item_id=old.id) then raise exception 'Item reserved for an accepted trade'; end if;
 else
 if exists(select 1 from public.collector_trade_reservations r join public.collection_items i on i.id=r.item_id where i.collection_id=old.id) then raise exception 'Collection contains reserved trade items'; end if;
 end if;
 if tg_op='DELETE' then return old; end if; return new;
end $$;
create trigger ca_trade_item_guard before update or delete on public.collection_items for each row execute function public.ca_trade_inventory_guard();
create trigger ca_trade_collection_guard before update or delete on public.collections for each row execute function public.ca_trade_inventory_guard();
create function public.ca_trade_validate(t uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.collector_trade_items x left join public.collection_items i on i.id=x.item_id left join public.collections c on c.id=i.collection_id where x.trade_id=t and (i.id is null or c.owner_id is distinct from x.owner_id or not c.is_public or i.availability<>'trade' or i.name is distinct from x.name or exists(select 1 from public.collector_trade_reservations r where r.item_id=x.item_id))) then raise exception 'An item is no longer available for trade'; end if;
end $$;
create function public.ca_trade_propose(p_recipient uuid,p_give uuid[],p_receive uuid[],p_note text) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); t uuid; n integer;
begin
 perform pg_advisory_xact_lock(821001);
 if u is null or u=p_recipient or not exists(select 1 from public.profiles where id=u and onboarded) or not exists(select 1 from public.profiles where id=p_recipient and onboarded) then raise exception 'Invalid collector'; end if;
 if coalesce(cardinality(p_give),0) not between 1 and 20 or coalesce(cardinality(p_receive),0) not between 1 and 20 then raise exception 'Select 1–20 items per side'; end if;
 insert into public.collector_trades(sender,recipient,note) values(u,p_recipient,coalesce(p_note,'')) returning id into t;
 insert into public.collector_trade_items select t,i.id,c.owner_id,i.name from public.collection_items i join public.collections c on c.id=i.collection_id where (i.id=any(p_give) and c.owner_id=u) or (i.id=any(p_receive) and c.owner_id=p_recipient);
 get diagnostics n=row_count;
 if n<>cardinality(p_give)+cardinality(p_receive) then raise exception 'Invalid or duplicate items'; end if;
 perform public.ca_trade_validate(t);
 perform public.ca_notification_emit(p_recipient,u,'trade_proposal',t);
 return t;
end $$;
create function public.ca_trade_respond(p_trade uuid,p_action text) returns void language plpgsql security definer set search_path='' as $$
declare t public.collector_trades; u uuid:=auth.uid();
begin
 perform pg_advisory_xact_lock(821001);
 select * into t from public.collector_trades where id=p_trade for update;
 if u is null or t.id is null or t.status<>'pending' or not ((u=t.recipient and p_action in ('accepted','declined')) or (u=t.sender and p_action='withdrawn')) then raise exception 'Trade action not permitted'; end if;
 if p_action='accepted' then perform public.ca_trade_validate(t.id); insert into public.collector_trade_reservations select item_id,t.id from public.collector_trade_items where trade_id=t.id; end if;
 update public.collector_trades set status=p_action,updated_at=now() where id=t.id;
 perform public.ca_notification_emit(case when u=t.sender then t.recipient else t.sender end,u,'trade_'||p_action,t.id);
end $$;
create function public.ca_trade_browse() returns table(id uuid,name text,category text,owner_id uuid,username text) language sql stable security definer set search_path='' as $$
 select i.id,i.name,i.category,c.owner_id,p.username from public.collection_items i join public.collections c on c.id=i.collection_id join public.profiles p on p.id=c.owner_id where auth.uid() is not null and c.is_public and p.onboarded and i.availability='trade' and not exists(select 1 from public.collector_trade_reservations r where r.item_id=i.id) order by i.created_at desc limit 500;
$$;
revoke all on function public.ca_trade_inventory_guard(),public.ca_trade_validate(uuid),public.ca_trade_propose(uuid,uuid[],uuid[],text),public.ca_trade_respond(uuid,text),public.ca_trade_browse() from public,anon,authenticated;
grant execute on function public.ca_trade_propose(uuid,uuid[],uuid[],text),public.ca_trade_respond(uuid,text),public.ca_trade_browse() to authenticated;
commit;
