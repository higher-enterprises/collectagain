begin;

-- Extend the existing catalog without changing how established item IDs resolve.
create table public.catalog_reference_details (
  catalog_id uuid primary key references ca.catalog(id) on delete cascade,
  manufacturer text, brand text, series text, item_number text, edition text,
  image_url text check (image_url ~ '^https://[^[:space:]]+$|^/images/[^[:space:]]+$'),
  image_source_url text,
  check (image_url is null or image_source_url is not null)
);
create table public.catalog_checklists (
  id uuid primary key default gen_random_uuid(),
  title text not null, category text not null,
  issue_year integer, manufacturer text, brand text, source_url text not null,
  published boolean not null default false
);
create table public.catalog_checklist_slots (
  id uuid primary key default gen_random_uuid(),
  checklist_id uuid not null references public.catalog_checklists on delete cascade,
  position integer not null check(position>0),
  label text not null,
  unique(checklist_id,position),
  unique(checklist_id,id)
);
create table public.catalog_checklist_matches (
  checklist_id uuid not null,
  slot_id uuid not null,
  catalog_id uuid references ca.catalog on delete cascade,
  primary key(slot_id,catalog_id),
  unique(checklist_id,catalog_id),
  foreign key(checklist_id,slot_id) references public.catalog_checklist_slots(checklist_id,id) on delete cascade
);
create table public.collection_builds (
  collection_id uuid primary key references public.collections on delete cascade,
  checklist_id uuid not null references public.catalog_checklists on delete restrict,
  generated_want_list uuid references ca.want_lists(id) on delete set null
);
-- A row is a confirmed match to a specific copy or listing, maintained by trusted importers.
create table public.catalog_market_matches (
  source text not null check(source in ('shopify','ebay')),
  listing_key text not null,
  catalog_id uuid not null references ca.catalog on delete cascade,
  offer_kind text not null check(offer_kind in ('sale','auction')),
  href text not null check(href ~ '^/marketplace/[^[:space:]]+$|^https://([a-z0-9-]+[.])*ebay[.]com/[^[:space:]]+$'),
  amount numeric check(amount>=0),
  currency text check(currency ~ '^[A-Z]{3}$'),
  valid_until timestamptz not null,
  primary key(source,listing_key),
  check((amount is null)=(currency is null))
);
alter table public.pro_exchange_entries add column catalog_id uuid references ca.catalog(id) on delete set null;
create index pro_exchange_catalog_lookup on public.pro_exchange_entries(catalog_id) where active and kind='mat';
create index catalog_market_lookup on public.catalog_market_matches(catalog_id,valid_until);
create index catalog_match_by_card on public.catalog_checklist_matches(catalog_id);
create index if not exists collections_by_catalog_item on public.collection_items(catalog_id) where catalog_id is not null;

do $$
declare t text;
begin
 foreach t in array array['catalog_reference_details','catalog_checklists','catalog_checklist_slots','catalog_checklist_matches','collection_builds','catalog_market_matches'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public, anon, authenticated',t);
   execute format('grant select, insert, update, delete on public.%I to service_role',t);
 end loop;
end $$;

create function public.ca_reference_image(p_catalog uuid) returns text
language sql stable security definer set search_path=''
as $$
 select d.image_url from public.catalog_reference_details d join ca.catalog c on c.id=d.catalog_id
 join ca.resources r on r.id=c.resource_id where d.catalog_id=p_catalog and r.published
$$;

create function public.ca_collectible_catalog(p_query text, p_decade integer, p_brand text, p_manufacturer text, p_offset integer)
returns table(id uuid,name text,category text,issue_year integer,manufacturer text,brand text,series text,item_number text,edition text,image_url text)
language sql stable security definer set search_path=''
as $$
 select c.id,r.name,k.name,c.issue_year,d.manufacturer,d.brand,d.series,d.item_number,d.edition,d.image_url
 from ca.catalog c join ca.resources r on r.id=c.resource_id join ca.categories k on k.slug=c.category_slug
 left join public.catalog_reference_details d on d.catalog_id=c.id
 where r.published and (p_decade is null or c.issue_year between p_decade and p_decade+9)
 and (p_brand is null or lower(d.brand)=lower(p_brand))
 and (p_manufacturer is null or lower(d.manufacturer)=lower(p_manufacturer))
 and (nullif(btrim(p_query),'') is null or position(lower(btrim(p_query)) in lower(concat_ws(' ',r.name,k.name,c.issue_year,d.manufacturer,d.brand,d.series,d.item_number,d.edition)))>0)
 order by r.name,c.id offset greatest(coalesce(p_offset,0),0) limit 41
$$;

create function public.ca_set_checklists()
returns table(id uuid,title text,category text,issue_year integer,manufacturer text,brand text)
language sql stable security definer set search_path=''
as $$
 select id,title,category,issue_year,manufacturer,brand from public.catalog_checklists k
 where k.published and exists(select 1 from public.catalog_checklist_slots s where s.checklist_id=k.id)
 order by title,id
$$;

create function public.ca_start_collection_build(p_checklist uuid,p_collection uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare viewer uuid:=auth.uid(); target uuid:=p_collection; checklist_name text;
begin
 if viewer is null then raise exception 'Sign in required'; end if;
 select k.title into strict checklist_name from public.catalog_checklists k
 where k.id=p_checklist and k.published and exists(select 1 from public.catalog_checklist_slots s where s.checklist_id=k.id);
 if target is null then
   insert into public.collections(owner_id,name) values(viewer,left(checklist_name,150)) returning id into target;
 elsif not exists(select 1 from public.collections c where c.id=target and c.owner_id=viewer) then
   raise exception 'Collection unavailable';
 end if;
 insert into public.collection_builds(collection_id,checklist_id) values(target,p_checklist)
 on conflict(collection_id) do update set checklist_id=excluded.checklist_id;
 return target;
end
$$;

create function public.ca_my_collection_builds()
returns table(collection_id uuid,collection_name text,checklist_id uuid,checklist_title text)
language sql stable security definer set search_path=''
as $$
 select c.id,c.name,k.id,k.title from public.collections c join public.collection_builds b on b.collection_id=c.id
 join public.catalog_checklists k on k.id=b.checklist_id where c.owner_id=auth.uid() and k.published order by c.name,c.id
$$;

create function public.ca_link_owned_catalog(p_item uuid,p_catalog uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare category_name text; catalog_year integer;
begin
 select k.name,c.issue_year into strict category_name,catalog_year
 from ca.catalog c join ca.resources r on r.id=c.resource_id join ca.categories k on k.slug=c.category_slug where c.id=p_catalog and r.published;
 update public.collection_items i set catalog_id=p_catalog,category=category_name,year=coalesce(catalog_year,i.year)
 where i.id=p_item and exists(select 1 from public.collections c where c.id=i.collection_id and c.owner_id=auth.uid());
 if not found then raise exception 'Collection item unavailable'; end if;
end
$$;

create function public.ca_collection_build_progress(p_collection uuid)
returns table(slot_id uuid,slot_number integer,label text,copies bigint,collectors bigint,trades bigint,sales bigint,auctions bigint,
 image_url text,own_candidates jsonb,catalog_options jsonb,offers jsonb,trade_catalog_id uuid,reciprocal jsonb,dealer_trades jsonb)
language sql stable security definer set search_path=''
as $$
 with slots as (
   select s.id,s.position,s.label from public.collection_builds b join public.collections c on c.id=b.collection_id
   join public.catalog_checklists k on k.id=b.checklist_id join public.catalog_checklist_slots s on s.checklist_id=k.id
   where b.collection_id=p_collection and c.owner_id=auth.uid() and k.published
 ), matches as (
   select m.slot_id,m.catalog_id,r.name,d.image_url from slots s join public.catalog_checklist_matches m on m.slot_id=s.id
   join ca.catalog c on c.id=m.catalog_id join ca.resources r on r.id=c.resource_id and r.published
   left join public.catalog_reference_details d on d.catalog_id=c.id
 ), counts as (
   select m.slot_id,count(*) filter(where i.collection_id=p_collection) copies,
     count(distinct c.owner_id) filter(where c.is_public and c.owner_id<>auth.uid()) collectors,
     count(*) filter(where c.is_public and c.owner_id<>auth.uid() and i.availability='trade' and p.onboarded and reservation.item_id is null) trades,
     count(*) filter(where c.is_public and c.owner_id<>auth.uid() and i.availability='sale') sales,
     (array_agg(distinct m.catalog_id) filter(where c.is_public and c.owner_id<>auth.uid() and i.availability='trade' and p.onboarded and reservation.item_id is null))[1] trade_catalog_id,
     jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'collection',c.name)) filter(where c.owner_id=auth.uid() and i.collection_id<>p_collection) own_candidates
   from matches m join public.collection_items i on i.catalog_id=m.catalog_id
   join public.collections c on c.id=i.collection_id and (c.is_public or c.owner_id=auth.uid())
   join public.profiles p on p.id=c.owner_id
   left join public.collector_trade_reservations reservation on reservation.item_id=i.id
   group by m.slot_id
 ), commercial as (
   select m.slot_id,count(*) filter(where o.offer_kind='sale') sales,count(*) filter(where o.offer_kind='auction') auctions,
    jsonb_agg(jsonb_build_object('kind',o.offer_kind,'amount',o.amount,'currency',o.currency,'href',o.href)
      order by o.currency,o.amount nulls last,o.source,o.listing_key) offers
   from matches m join public.catalog_market_matches o on o.catalog_id=m.catalog_id and o.valid_until>now()
   group by m.slot_id
 ), dealer_supply as (
   select m.slot_id,count(*) listed,
     jsonb_agg(jsonb_build_object('slug',l.slug,'name',l.name,'entry',e.id) order by l.name,e.id) listings
   from matches m join public.pro_exchange_entries e on e.catalog_id=m.catalog_id and e.active and e.kind='mat'
   join public.directory_listings l on l.id=e.listing_id and l.published and l.pro_public_ready and not l.is_demo
   group by m.slot_id
 ), reciprocal as (
   select distinct on (m.slot_id) m.slot_id,
     jsonb_build_object('other',target.username,'catalog',m.catalog_id,'receive',wanted.id,'give',mine.id,'give_name',mine.name) suggestion
   from matches m join public.collection_items wanted on wanted.catalog_id=m.catalog_id and wanted.availability='trade'
   join public.collections dealer on dealer.id=wanted.collection_id and dealer.is_public and dealer.owner_id<>auth.uid()
   join public.profiles target on target.id=dealer.owner_id and target.onboarded
   join ca.want_lists wl on wl.owner_id=dealer.owner_id and wl.is_public
   join ca.want_list_items wi on wi.list_id=wl.id and wi.acquisition_method in ('trade','either')
   join public.collection_items mine on mine.catalog_id=wi.catalog_id and mine.availability='trade'
   join public.collections own on own.id=mine.collection_id and own.owner_id=auth.uid() and own.is_public
   where not exists(select 1 from public.collector_trade_reservations hold where hold.item_id in (wanted.id,mine.id))
   order by m.slot_id,wanted.id,mine.id
 ), options as (
   select slot_id,min(image_url) image_url,jsonb_agg(jsonb_build_object('id',catalog_id,'name',name) order by name,catalog_id) items
   from matches group by slot_id
 )
 select s.id,s.position,s.label,coalesce(a.copies,0),coalesce(a.collectors,0),coalesce(a.trades,0)+coalesce(d.listed,0),
   coalesce(a.sales,0)+coalesce(b.sales,0),coalesce(b.auctions,0),o.image_url,
   coalesce(a.own_candidates,'[]'),coalesce(o.items,'[]'),coalesce(b.offers,'[]'),a.trade_catalog_id,r.suggestion,coalesce(d.listings,'[]')
 from slots s left join counts a on a.slot_id=s.id left join commercial b on b.slot_id=s.id
 left join options o on o.slot_id=s.id left join reciprocal r on r.slot_id=s.id left join dealer_supply d on d.slot_id=s.id order by s.position
$$;

create function public.ca_move_copy_to_build(p_collection uuid,p_item uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
 update public.collection_items i set collection_id=p_collection
 where i.id=p_item
   and exists(select 1 from public.collections source where source.id=i.collection_id and source.owner_id=auth.uid())
   and exists(
     select 1 from public.collections target join public.collection_builds b on b.collection_id=target.id
     join public.catalog_checklists k on k.id=b.checklist_id and k.published
     join public.catalog_checklist_matches m on m.checklist_id=b.checklist_id
     join ca.catalog c on c.id=m.catalog_id join ca.resources r on r.id=c.resource_id and r.published
     where target.id=p_collection and target.owner_id=auth.uid() and m.catalog_id=i.catalog_id
   );
 if not found then raise exception 'This copy cannot be moved to the selected build'; end if;
end
$$;
revoke all on function public.ca_move_copy_to_build(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ca_move_copy_to_build(uuid,uuid) to authenticated;

create function public.ca_catalog_trades(p_catalog uuid)
returns table(id uuid,name text,category text,owner_id uuid,username text,catalog_id uuid,image_url text)
language sql stable security definer set search_path=''
as $$
 select i.id,i.name,i.category,c.owner_id,p.username,i.catalog_id,i.image_url
 from public.collection_items i join public.collections c on c.id=i.collection_id
 join public.profiles p on p.id=c.owner_id
 where auth.uid() is not null and c.is_public and p.onboarded and i.availability='trade'
   and (p_catalog is null or i.catalog_id=p_catalog or c.owner_id=auth.uid())
   and not exists(select 1 from public.collector_trade_reservations r where r.item_id=i.id)
 order by (c.owner_id=auth.uid()) desc,i.created_at desc,i.id limit 500
$$;
revoke all on function public.ca_catalog_trades(uuid) from public,anon,authenticated;
grant execute on function public.ca_catalog_trades(uuid) to authenticated;

create function public.ca_export_build_wants(p_collection uuid,p_method text)
returns text language plpgsql security definer set search_path=''
as $$
declare
 owner uuid:=auth.uid(); name_of_build text; list_name text; want_id uuid;
begin
 if p_method is null or p_method not in ('buy','trade','either') then raise exception 'Invalid acquisition method'; end if;
 select c.name,b.generated_want_list into strict name_of_build,want_id from public.collections c join public.collection_builds b on b.collection_id=c.id
 join public.catalog_checklists k on k.id=b.checklist_id where c.id=p_collection and c.owner_id=owner and k.published for update of b;
 list_name:=left(name_of_build,130)||' · Missing items';
 if want_id is null then
   insert into ca.want_lists(owner_id,name) values(owner,list_name) returning id into want_id;
   update public.collection_builds set generated_want_list=want_id where collection_id=p_collection;
 else
   update ca.want_lists set name=list_name where id=want_id and owner_id=owner;
   if not found then raise exception 'Want List unavailable'; end if;
   delete from ca.want_list_items where list_id=want_id;
 end if;
 insert into ca.want_list_items(list_id,catalog_id,acquisition_method)
 select want_id,(entry->>'id')::uuid,p_method from public.ca_collection_build_progress(p_collection) progress
 cross join lateral jsonb_array_elements(progress.catalog_options) entry where progress.copies=0
 on conflict do nothing;
 if not found then raise exception 'No missing catalog items to add'; end if;
 return list_name;
end
$$;
revoke all on function public.ca_export_build_wants(uuid,text) from public,anon,authenticated;
grant execute on function public.ca_export_build_wants(uuid,text) to authenticated;

revoke all on function public.ca_reference_image(uuid),public.ca_collectible_catalog(text,integer,text,text,integer),
 public.ca_set_checklists(),public.ca_start_collection_build(uuid,uuid),public.ca_my_collection_builds(),
 public.ca_link_owned_catalog(uuid,uuid),public.ca_collection_build_progress(uuid) from public,anon,authenticated;
grant execute on function public.ca_reference_image(uuid),public.ca_collectible_catalog(text,integer,text,text,integer),public.ca_set_checklists() to anon,authenticated;
grant execute on function public.ca_start_collection_build(uuid,uuid),public.ca_my_collection_builds(),
 public.ca_link_owned_catalog(uuid,uuid),public.ca_collection_build_progress(uuid) to authenticated;
commit;
