begin;
select pg_advisory_xact_lock(821001);
do $repair$
declare
  collector_id uuid;
  checklist uuid;
  catalog_card uuid;
  destination uuid;
  copy_id uuid;
  copy_collection uuid;
  copy_catalog uuid;
  copy_serial text;
  set_name constant text := '2002–03 Fleer Platinum Basketball — Platinum Finish /100';
  copy_name constant text := '2002-03 Fleer Platinum Finish Mike Miller #68 — 35/100';
begin
  select p.id into collector_id
  from auth.users u join public.profiles p on p.id=u.id
  where lower(u.email)='bigo@bigoscollectibles.com';
  if collector_id is null then raise exception 'Big O’s Collect Again profile is missing in this project'; end if;

  select k.id,m.catalog_id into strict checklist,catalog_card
  from public.catalog_checklists k
  join public.catalog_checklist_slots s on s.checklist_id=k.id and s.position=68
  join public.catalog_checklist_matches m on m.slot_id=s.id
  join ca.catalog cc on cc.id=m.catalog_id
  join ca.resources r on r.id=cc.resource_id
  where k.title=set_name and k.published and r.published and r.name ilike '%Platinum Finish #68 Mike Miller%';

  select i.id,i.collection_id,i.catalog_id,i.instance_attributes->>'serial_number'
  into copy_id,copy_collection,copy_catalog,copy_serial
  from public.collection_items i join public.collections c on c.id=i.collection_id
  where c.owner_id=collector_id and
    ((i.catalog_id=catalog_card and i.instance_attributes->>'serial_number'='35/100') or i.name=copy_name)
  order by exists(select 1 from public.collection_builds b where b.collection_id=c.id and b.checklist_id=checklist) desc,i.id
  limit 1;

  select c.id into destination from public.collections c
  join public.collection_builds b on b.collection_id=c.id
  where c.owner_id=collector_id and b.checklist_id=checklist
  order by (c.id=copy_collection) desc nulls last,c.id limit 1;

  if destination is null then
    insert into public.collections(owner_id,name,is_public)
    values(collector_id,set_name,false) returning id into destination;
    insert into public.collection_builds(collection_id,checklist_id) values(destination,checklist);
  end if;

  if copy_id is null then
    insert into public.collection_items(collection_id,name,category,year,catalog_id,manufacturer,availability,instance_attributes)
    values(destination,copy_name,'Sports Cards',2003,catalog_card,'Fleer/SkyBox International','collection',
      jsonb_build_object('serial_number','35/100','card_number','68','season','2002-03','team','Memphis Grizzlies'));
  elsif copy_collection is distinct from destination or copy_catalog is distinct from catalog_card
    or copy_serial is distinct from '35/100' then
    update public.collection_items
    set collection_id=destination,catalog_id=catalog_card,
        instance_attributes=coalesce(instance_attributes,'{}'::jsonb)||jsonb_build_object('serial_number','35/100')
    where id=copy_id;
  end if;
end
$repair$;

commit;

select u.email as sign_in_as,c.name as collection,s.position as card_number,
  i.instance_attributes->>'serial_number' as serial_number,count(*) as linked_copies
from public.collection_items i
join public.collections c on c.id=i.collection_id
join auth.users u on u.id=c.owner_id
join public.collection_builds b on b.collection_id=c.id
join public.catalog_checklist_slots s on s.checklist_id=b.checklist_id and s.position=68
join public.catalog_checklist_matches m on m.slot_id=s.id and m.catalog_id=i.catalog_id
where lower(u.email)='bigo@bigoscollectibles.com' and i.instance_attributes->>'serial_number'='35/100'
group by u.email,c.id,c.name,s.position,i.instance_attributes->>'serial_number';
