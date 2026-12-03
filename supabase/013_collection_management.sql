begin;
create or replace function public.ca_inventory_catalog_search(p_query text) returns table(id uuid,name text,category text,year integer) language sql stable security invoker set search_path='' as $$
 select c.id,r.name,k.name,c.issue_year from ca.catalog c join ca.resources r on r.id=c.resource_id join ca.categories k on k.slug=c.category_slug where r.published and length(trim(p_query))>=2 and r.name ilike '%'||p_query||'%' order by r.name limit 30;
$$;
create or replace function public.ca_add_owned_collectible(p_collection uuid,p_new_name text,p_public boolean,p_item jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare cid uuid:=p_collection; uid uuid:=auth.uid(); item_id uuid; cat uuid; actual_category text;
begin
 if uid is null then raise exception 'Sign in required'; end if;
 cat:=nullif(p_item->>'catalog_id','')::uuid;
 if cat is not null then
 select k.name into actual_category from ca.catalog c join ca.resources r on r.id=c.resource_id join ca.categories k on k.slug=c.category_slug where c.id=cat and r.published;
 if actual_category is null then raise exception 'Catalog item unavailable'; end if;
 else actual_category:=p_item->>'category'; end if;
 if not exists(select 1 from ca.categories where name=actual_category) then raise exception 'Invalid category'; end if;
 if cid is null then insert into public.collections(owner_id,name,is_public) values(uid,trim(p_new_name),coalesce(p_public,false)) returning id into cid;
 elsif not exists(select 1 from public.collections where id=cid and owner_id=uid) then raise exception 'Collection not owned by you'; end if;
 if p_item->>'image_url' is not null and not exists(select 1 from public.collector_media_assets where owner_id=uid and 'cloudinary:'||id::text=p_item->>'image_url') then raise exception 'Image not owned by you'; end if;
 insert into public.collection_items(collection_id,name,category,year,catalog_id,manufacturer,condition,grade,description,availability,image_url,instance_attributes) values(cid,trim(p_item->>'name'),actual_category,(p_item->>'year')::integer,cat,p_item->>'manufacturer',p_item->>'condition',p_item->>'grade',p_item->>'description',coalesce(p_item->>'availability','collection'),p_item->>'image_url',coalesce(p_item->'instance_attributes','{}'::jsonb)) returning id into item_id;
 return item_id;
end $$;
revoke all on function public.ca_add_owned_collectible(uuid,text,boolean,jsonb) from public,anon;
grant execute on function public.ca_add_owned_collectible(uuid,text,boolean,jsonb) to authenticated;
grant execute on function public.ca_inventory_catalog_search(text) to authenticated;
commit;
