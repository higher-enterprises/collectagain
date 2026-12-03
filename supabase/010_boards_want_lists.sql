begin;
create table public.collector_boards (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 150), is_public boolean not null default false, created_at timestamptz not null default now()
);
create table public.collector_board_items (
 board_id uuid references public.collector_boards(id) on delete cascade, item_id uuid references public.collection_items(id) on delete cascade, primary key(board_id,item_id)
);
alter table public.collector_boards enable row level security;
alter table public.collector_board_items enable row level security;
grant select on public.collector_boards,public.collector_board_items to anon,authenticated;
grant insert,update,delete on public.collector_boards,public.collector_board_items to authenticated;
create policy board_read on public.collector_boards for select using(is_public or owner_id=auth.uid());
create policy board_write on public.collector_boards for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create policy board_item_read on public.collector_board_items for select using(exists(select 1 from public.collector_boards b join public.collection_items i on i.id=item_id join public.collections c on c.id=i.collection_id where b.id=board_id and c.owner_id=b.owner_id));
create policy board_item_write on public.collector_board_items for all to authenticated using(exists(select 1 from public.collector_boards b where b.id=board_id and b.owner_id=auth.uid())) with check(exists(select 1 from public.collector_boards b join public.collection_items i on i.id=item_id join public.collections c on c.id=i.collection_id where b.id=board_id and b.owner_id=auth.uid() and c.owner_id=auth.uid()));
-- Keep existing want lists private by default. Expose only explicitly published lists.
alter table ca.want_lists add column if not exists is_public boolean not null default false;
grant select on ca.want_lists,ca.want_list_items to anon;
create policy want_public_read on ca.want_lists for select using(is_public);
create policy want_item_public_read on ca.want_list_items for select using(exists(select 1 from ca.want_lists w where w.id=list_id and w.is_public));
-- Security-invoker RPCs avoid requiring ca in PostgREST exposed schemas.
create function public.ca_wants(p_owner uuid) returns table(id uuid,name text,is_public boolean,items jsonb) language sql stable security invoker set search_path='' as $$
 select w.id,w.name,w.is_public,coalesce((select jsonb_agg(jsonb_build_object('id',i.catalog_id,'name',r.name,'method',i.acquisition_method,'quantity',i.desired_quantity)) from ca.want_list_items i join ca.catalog c on c.id=i.catalog_id join ca.resources r on r.id=c.resource_id where i.list_id=w.id),'[]'::jsonb) from ca.want_lists w where w.owner_id=p_owner order by w.created_at desc;
$$;
create function public.ca_catalog_search(p_query text) returns table(id uuid,name text) language sql stable security invoker set search_path='' as $$ select c.id,r.name from ca.catalog c join ca.resources r on r.id=c.resource_id where length(trim(p_query))>=2 and r.name ilike '%'||p_query||'%' order by r.name limit 30 $$;
create function public.ca_want_change(p_action text,p_list uuid default null,p_name text default null,p_catalog uuid default null,p_public boolean default false,p_method text default 'either') returns void language plpgsql security invoker set search_path='' as $$ begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if p_action='create' then if length(trim(coalesce(p_name,''))) not between 1 and 150 then raise exception 'Invalid name'; end if; insert into ca.want_lists(owner_id,name) values(auth.uid(),trim(p_name));
 elsif p_action='visibility' then update ca.want_lists set is_public=p_public where id=p_list and owner_id=auth.uid();
 elsif p_action='delete' then delete from ca.want_lists where id=p_list and owner_id=auth.uid();
 elsif p_action='add' then if not exists(select 1 from ca.catalog where id=p_catalog) then raise exception 'Catalog item unavailable'; end if; insert into ca.want_list_items(list_id,catalog_id,acquisition_method) values(p_list,p_catalog,p_method) on conflict(list_id,catalog_id) do update set acquisition_method=excluded.acquisition_method;
 elsif p_action='remove' then delete from ca.want_list_items where list_id=p_list and catalog_id=p_catalog;
 else raise exception 'Unknown action'; end if;
end $$;
revoke all on function public.ca_want_change(text,uuid,text,uuid,boolean,text) from public,anon;
grant execute on function public.ca_want_change(text,uuid,text,uuid,boolean,text) to authenticated;
grant execute on function public.ca_wants(uuid),public.ca_catalog_search(text) to anon,authenticated;
commit;
