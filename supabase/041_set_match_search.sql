begin;

create function public.ca_collection_build_checklist(p_collection uuid)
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
 ), owned as (
   select m.slot_id,count(*) filter(where i.collection_id=p_collection) copies,
     jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'collection',c.name))
       filter(where i.collection_id<>p_collection) candidates
   from matches m join public.collection_items i on i.catalog_id=m.catalog_id
   join public.collections c on c.id=i.collection_id and c.owner_id=auth.uid()
   group by m.slot_id
 ), options as (
   select slot_id,min(image_url) image_url,jsonb_agg(jsonb_build_object('id',catalog_id,'name',name) order by name,catalog_id) items
   from matches group by slot_id
 )
 select s.id,s.position,s.label,coalesce(a.copies,0),0::bigint,0::bigint,0::bigint,0::bigint,
   o.image_url,coalesce(a.candidates,'[]'),coalesce(o.items,'[]'),'[]'::jsonb,null::uuid,null::jsonb,'[]'::jsonb
 from slots s left join owned a on a.slot_id=s.id left join options o on o.slot_id=s.id order by s.position
$$;

create function public.ca_find_set_matches(p_collection uuid, p_sources text[], p_slot uuid default null)
returns table(slot_id uuid,slot_number integer,label text,copies bigint,collectors bigint,trades bigint,sales bigint,auctions bigint,
 image_url text,own_candidates jsonb,catalog_options jsonb,offers jsonb,trade_catalog_id uuid,reciprocal jsonb,dealer_trades jsonb)
language sql stable security definer set search_path=''
as $$
 with slots as (
   select s.id,s.position,s.label from public.collection_builds b join public.collections c on c.id=b.collection_id
   join public.catalog_checklists k on k.id=b.checklist_id join public.catalog_checklist_slots s on s.checklist_id=k.id
   where b.collection_id=p_collection and c.owner_id=auth.uid() and k.published and (p_slot is null or s.id=p_slot)
 ), matches as (
   select m.slot_id,m.catalog_id,r.name,d.image_url from slots s join public.catalog_checklist_matches m on m.slot_id=s.id
   join ca.catalog c on c.id=m.catalog_id join ca.resources r on r.id=c.resource_id and r.published
   left join public.catalog_reference_details d on d.catalog_id=c.id
 ), counts as (
   select m.slot_id,count(*) filter(where i.collection_id=p_collection) copies,
     count(distinct c.owner_id) filter(where 'collections'=any(p_sources) and c.is_public and c.owner_id<>auth.uid() and p.onboarded and p.username is not null) collectors,
     count(*) filter(where c.is_public and c.owner_id<>auth.uid() and 'trademats'=any(p_sources) and i.availability='trade' and p.onboarded and reservation.item_id is null) trades,
     count(*) filter(where c.is_public and c.owner_id<>auth.uid() and 'marketplace'=any(p_sources) and i.availability='sale' and p.onboarded and p.username is not null) sales,
     (array_agg(distinct m.catalog_id) filter(where c.is_public and c.owner_id<>auth.uid() and 'trademats'=any(p_sources) and i.availability='trade' and p.onboarded and reservation.item_id is null))[1] trade_catalog_id,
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
     and ((o.offer_kind='sale' and 'marketplace'=any(p_sources)) or (o.offer_kind='auction' and 'auctions'=any(p_sources)))
   group by m.slot_id
 ), dealer_supply as (
   select m.slot_id,count(*) listed,
     jsonb_agg(jsonb_build_object('slug',l.slug,'name',l.name,'entry',e.id) order by l.name,e.id) listings
   from matches m join public.pro_exchange_entries e on e.catalog_id=m.catalog_id and e.active and e.kind='mat' and 'trademats'=any(p_sources)
   join public.directory_listings l on l.id=e.listing_id and l.published and l.pro_public_ready and not l.is_demo
   group by m.slot_id
 ), reciprocal as (
   select distinct on (m.slot_id) m.slot_id,
     jsonb_build_object('other',target.username,'catalog',m.catalog_id,'receive',wanted.id,'give',mine.id,'give_name',mine.name) suggestion
   from matches m join public.collection_items wanted on wanted.catalog_id=m.catalog_id and wanted.availability='trade' and 'trademats'=any(p_sources)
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


create function public.ca_set_card_collectors(p_collection uuid,p_slot uuid)
returns table(username text,copies bigint,set_slots bigint,needed_slots bigint,trade_copies bigint,sale_copies bigint,
 trade_catalog_id uuid,suggested_give uuid,suggested_receive uuid)
language sql stable security definer set search_path=''
as $$
 with target as (
   select b.checklist_id
   from public.collection_builds b join public.collections c on c.id=b.collection_id
   join public.catalog_checklists k on k.id=b.checklist_id
   join public.catalog_checklist_slots slot on slot.checklist_id=k.id and slot.id=p_slot
   where c.id=p_collection and c.owner_id=auth.uid() and k.published
 ), accepted as (
   select m.slot_id,m.catalog_id from target t join public.catalog_checklist_matches m on m.checklist_id=t.checklist_id
   join ca.catalog cc on cc.id=m.catalog_id join ca.resources r on r.id=cc.resource_id and r.published
 ), owned as (
   select distinct a.slot_id from accepted a join public.collection_items i on i.catalog_id=a.catalog_id
   where i.collection_id=p_collection
 ), holders as (
   select c.owner_id,p.username,count(*) copies,
     count(*) filter(where i.availability='trade' and hold.item_id is null) trade_copies,
     count(*) filter(where i.availability='sale') sale_copies,
     (array_agg(i.catalog_id order by i.id) filter(where i.availability='trade' and hold.item_id is null))[1] trade_catalog_id
   from accepted a join public.collection_items i on i.catalog_id=a.catalog_id
   join public.collections c on c.id=i.collection_id and c.is_public and c.owner_id<>auth.uid()
   join public.profiles p on p.id=c.owner_id and p.onboarded and p.username is not null
   left join public.collector_trade_reservations hold on hold.item_id=i.id
   where a.slot_id=p_slot group by c.owner_id,p.username
 )
 select h.username,h.copies,coverage.total,coverage.needed,h.trade_copies,h.sale_copies,
    coalesce(pair.catalog_id,h.trade_catalog_id),pair.give,pair.receive
 from holders h
 cross join lateral (
   select count(distinct a.slot_id) total,count(distinct a.slot_id) filter(where o.slot_id is null) needed
   from accepted a join public.collection_items i on i.catalog_id=a.catalog_id
   join public.collections c on c.id=i.collection_id and c.is_public and c.owner_id=h.owner_id
   left join owned o on o.slot_id=a.slot_id
 ) coverage
 left join lateral (
   select my_item.id give,their_item.id receive,their_item.catalog_id
   from accepted a join public.collection_items their_item on their_item.catalog_id=a.catalog_id and their_item.availability='trade'
   join public.collections their_collection on their_collection.id=their_item.collection_id
      and their_collection.owner_id=h.owner_id and their_collection.is_public
   join ca.want_lists wl on wl.owner_id=h.owner_id and wl.is_public
   join ca.want_list_items wi on wi.list_id=wl.id and wi.acquisition_method in ('trade','either')
   join public.collection_items my_item on my_item.catalog_id=wi.catalog_id and my_item.availability='trade'
   join public.collections mine on mine.id=my_item.collection_id and mine.owner_id=auth.uid() and mine.is_public
   where a.slot_id=p_slot and not exists(
     select 1 from public.collector_trade_reservations hold where hold.item_id in (their_item.id,my_item.id)
   )
   order by their_item.id,my_item.id limit 1
 ) pair on true
 order by coverage.needed desc,h.copies desc,h.username limit 100
$$;

revoke all on function public.ca_collection_build_checklist(uuid),public.ca_find_set_matches(uuid,text[],uuid),
 public.ca_set_card_collectors(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ca_collection_build_checklist(uuid),public.ca_find_set_matches(uuid,text[],uuid),
 public.ca_set_card_collectors(uuid,uuid) to authenticated;
commit;
