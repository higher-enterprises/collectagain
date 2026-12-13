begin;
create or replace function public.ca_era_collections(p_decade integer) returns table(id uuid,name text,description text,cover_url text,profiles jsonb) language sql stable security invoker set search_path='' as $$
 select c.id,c.name,c.description,c.cover_url,jsonb_build_object('username',p.username) from public.collections c join public.profiles p on p.id=c.owner_id where c.is_public and p.onboarded and p.username is not null and p_decade between 1800 and 2090 and p_decade%10=0 and exists(select 1 from public.collection_items i where i.collection_id=c.id) and not exists(select 1 from public.collection_items i where i.collection_id=c.id and (i.year is null or i.year<p_decade or i.year>=p_decade+10)) order by c.created_at desc limit 7;
$$;
create or replace function public.ca_era_trades(p_decade integer) returns table(id uuid,name text,category text,owner_id uuid,username text,image_url text) language sql stable security definer set search_path='' as $$
 select i.id,i.name,i.category,c.owner_id,p.username,i.image_url from public.collection_items i join public.collections c on c.id=i.collection_id join public.profiles p on p.id=c.owner_id where auth.uid() is not null and c.is_public and p.onboarded and i.availability='trade' and p_decade between 1800 and 2090 and p_decade%10=0 and i.year>=p_decade and i.year<p_decade+10 and not exists(select 1 from public.collector_trade_reservations r where r.item_id=i.id) order by i.created_at desc limit 500;
$$;
revoke all on function public.ca_era_collections(integer),public.ca_era_trades(integer) from public,anon,authenticated;
grant execute on function public.ca_era_collections(integer),public.ca_era_trades(integer) to authenticated;
commit;
