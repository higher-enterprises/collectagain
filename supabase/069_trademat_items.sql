begin;
create or replace function public.ca_trademat_items(p_catalog uuid)
returns table(id uuid,name text,category text,owner_id uuid,username text,catalog_id uuid,image_url text,year integer)
language sql stable security definer set search_path='' as $$
select i.id,i.name,i.category,c.owner_id,p.username,i.catalog_id,i.image_url,i.year::integer
from public.collection_items i join public.collections c on c.id=i.collection_id join public.profiles p on p.id=c.owner_id
where auth.uid() is not null and c.is_public and p.onboarded and i.availability='trade'
and (p_catalog is null or i.catalog_id=p_catalog or c.owner_id=auth.uid())
and not exists(select 1 from public.collector_trade_reservations r where r.item_id=i.id)
order by (c.owner_id=auth.uid()) desc,i.created_at desc,i.id limit 500;
$$;
revoke all on function public.ca_trademat_items(uuid) from public,anon,authenticated;
grant execute on function public.ca_trademat_items(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
