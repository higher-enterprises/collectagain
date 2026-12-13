begin;
create table public.collection_consignments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.collection_items(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.directory_listings(id) on delete restrict,
  item_name text not null,
  status text not null check(status in ('requested','active','declined','withdrawn','returned')),
  created_at timestamptz not null default now()
);
create unique index collection_consignments_open on public.collection_consignments(item_id)
  where status in ('requested','active');
create index collection_consignments_business on public.collection_consignments(listing_id,created_at desc);
alter table public.collection_consignments enable row level security;
revoke all on public.collection_consignments from public,anon,authenticated;
grant select on public.collection_consignments to authenticated;
create policy collection_consignments_read on public.collection_consignments for select to authenticated
using (owner_id=auth.uid() or public.ca_business_manager(listing_id));

create function public.ca_available_consignment_dealers()
returns table(id uuid,name text)
language sql stable security definer set search_path=''
as $$
 select d.id,d.name from public.directory_listings d
 where auth.uid() is not null and d.published and d.pro_public_ready and not d.is_demo
   and ('consign'=any(d.capabilities) or d.slug='bigos-collectibles')
   and exists(select 1 from public.commercial_representatives r where r.listing_id=d.id and r.role='manager')
 order by d.name,d.id
$$;

create function public.ca_request_collection_consignment(p_item uuid,p_listing uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare owner uuid:=auth.uid(); selected_item text; request_id uuid;
begin
 if owner is null then raise exception 'Sign in required'; end if;
 if not exists(select 1 from public.ca_available_consignment_dealers() where id=p_listing) then
   raise exception 'This dealer is unavailable for consignment';
 end if;
 perform pg_advisory_xact_lock(821001);
 select i.name into selected_item from public.collection_items i join public.collections c on c.id=i.collection_id
 where i.id=p_item and c.owner_id=owner for update of i;
 if not found then raise exception 'Collectible unavailable'; end if;
 if exists(select 1 from public.collection_consignments where item_id=p_item and status in ('requested','active')) then
   raise exception 'This collectible already has an open consignment';
 end if;
 -- The trade inventory trigger rejects reserved items using the same transaction lock.
 update public.collection_items set availability='collection' where id=p_item;
 insert into public.collection_consignments(item_id,owner_id,listing_id,item_name,status)
 values(p_item,owner,p_listing,selected_item,case when public.ca_business_manager(p_listing) then 'active' else 'requested' end)
 returning id into request_id;
 return request_id;
end
$$;

create function public.ca_collection_consignment_action(p_id uuid,p_action text)
returns void language plpgsql security definer set search_path=''
as $$
declare entry public.collection_consignments%rowtype;
begin
 perform pg_advisory_xact_lock(821001);
 select * into entry from public.collection_consignments where id=p_id for update;
 if not found then raise exception 'Consignment unavailable'; end if;
 if p_action='withdrawn' and entry.status='requested' and entry.owner_id=auth.uid() then
   update public.collection_consignments set status='withdrawn' where id=p_id;
 elsif public.ca_business_manager(entry.listing_id) and
   ((entry.status='requested' and p_action in ('active','declined')) or (entry.status='active' and p_action='returned')) then
   update public.collection_consignments set status=p_action where id=p_id;
 else raise exception 'That consignment action is unavailable';
 end if;
end
$$;

create function public.ca_guard_consigned_collection_item()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 perform pg_advisory_xact_lock(821001);
 if exists(select 1 from public.collection_consignments x where x.item_id=old.id and x.status in ('requested','active')) then
   if tg_op='DELETE' then raise exception 'Close the open consignment before removing this item'; end if;
   if new.availability<>'collection' then raise exception 'Close the open consignment before offering this item elsewhere'; end if;
   if new.collection_id is distinct from old.collection_id and not exists(
     select 1 from public.collections a join public.collections b on b.id=new.collection_id
     where a.id=old.collection_id and a.owner_id=b.owner_id
   ) then raise exception 'Consigned items may only move between collections owned by the same collector'; end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end
$$;
create trigger ca_consigned_collection_item_guard before update or delete on public.collection_items
 for each row execute function public.ca_guard_consigned_collection_item();

create function public.ca_active_item_consignment(p_item uuid)
returns text language sql stable security definer set search_path=''
as $$
 select d.name from public.collection_consignments x join public.collection_items i on i.id=x.item_id
 join public.collections c on c.id=i.collection_id join public.directory_listings d on d.id=x.listing_id
 where x.item_id=p_item and x.status='active' and (c.is_public or c.owner_id=auth.uid())
$$;

revoke all on function public.ca_available_consignment_dealers(),public.ca_request_collection_consignment(uuid,uuid),
 public.ca_collection_consignment_action(uuid,text),public.ca_guard_consigned_collection_item(),
 public.ca_active_item_consignment(uuid) from public,anon,authenticated;
grant execute on function public.ca_available_consignment_dealers(),public.ca_request_collection_consignment(uuid,uuid),
 public.ca_collection_consignment_action(uuid,text) to authenticated;
grant execute on function public.ca_active_item_consignment(uuid) to anon,authenticated;
commit;
