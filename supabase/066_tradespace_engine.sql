begin;
create table public.ts_trades(id uuid primary key default gen_random_uuid(), platform text not null default 'collectagain', parties text[] not null check(cardinality(parties)=2 and parties[1]<>parties[2]), proposer text not null, revision integer not null default 1, status text not null default 'pending', terms jsonb not null, signatures jsonb not null default '{}', confirmations text[] not null default '{}', verified text[] not null default '{}', created_at timestamptz not null default now());
create table public.ts_events(id bigint generated always as identity primary key, trade_id uuid not null references public.ts_trades, actor uuid not null, kind text not null, detail jsonb not null, created_at timestamptz not null default now());
create table public.ts_reservations(item text primary key, trade_id uuid not null references public.ts_trades);
create table public.ts_credentials(trade_id uuid references public.ts_trades, party text, digest text not null, expires_at timestamptz not null, primary key(trade_id,party));
create table public.ts_exchange_hosts(listing_id uuid primary key references public.directory_listings, instructions text not null, enabled boolean not null default true);
create index ts_parties_idx on public.ts_trades using gin(parties);
create index ts_events_trade_idx on public.ts_events(trade_id,id);
alter table public.ts_trades enable row level security;
alter table public.ts_events enable row level security;
alter table public.ts_reservations enable row level security;
alter table public.ts_credentials enable row level security;
alter table public.ts_exchange_hosts enable row level security;
revoke all on public.ts_trades,public.ts_events,public.ts_reservations,public.ts_credentials,public.ts_exchange_hosts from public,anon,authenticated;
create function public.ts_can_act(p text) returns boolean language sql stable security definer set search_path='' as $$ select auth.uid() is not null and (p='collector:'||auth.uid()::text or (p like 'dealer:%' and exists(select 1 from public.commercial_representatives r join public.directory_listings d on d.id=r.listing_id where 'dealer:'||r.listing_id::text=p and r.user_id=auth.uid() and r.role='manager' and d.published and not d.is_demo and exists(select 1 from public.business_claims c where c.listing_id=d.id and c.status='approved' and c.reviewed_at is not null and c.reviewed_by is not null and (c.proof_path is not null or c.review_note like 'Administrator attested evidence review: %'))))) $$;
create function public.ts_inventory(p_owner text default null) returns table(item text,owner text,title text,snapshot jsonb) language sql stable security definer set search_path='' as $$
 select 'collector:'||i.id::text,'collector:'||c.owner_id::text,i.name,jsonb_build_object('title',i.name,'description',i.description,'condition',i.condition,'grade',i.grade,'image',i.image_url,'category',i.category) from public.collection_items i join public.collections c on c.id=i.collection_id where c.is_public and i.availability='trade' and not exists(select 1 from public.collector_trade_reservations r where r.item_id=i.id) and not exists(select 1 from public.ts_reservations r where r.item='collector:'||i.id::text) and (p_owner is null or p_owner='collector:'||c.owner_id::text)
 union all select 'dealer:'||i.id::text,'dealer:'||i.listing_id::text,i.snapshot->>'title',jsonb_build_object('title',i.snapshot->>'title','description',i.snapshot->>'description','classification',i.snapshot->'classification','images',i.snapshot->'images','variants',i.snapshot->'variants') from public.ca_dealer_inventory i join public.directory_listings d on d.id=i.listing_id where i.published and i.tradeable and i.source_available and d.published and not d.is_demo and not exists(select 1 from public.ts_reservations r where r.item='dealer:'||i.id::text) and (p_owner is null or p_owner='dealer:'||i.listing_id::text) $$;
create function public.ts_browse(p_owner text default null,p_query text default '') returns table(item text,owner text,title text) language sql stable security definer set search_path='' as $$ select i.item,i.owner,i.title from public.ts_inventory(p_owner) i where auth.uid() is not null and i.title ilike '%'||left(p_query,200)||'%' order by i.title,i.item limit 100 $$;
create function public.ts_terms(a text,b text,g text[],r text[],method text,place text) returns jsonb language plpgsql security definer set search_path='' as $$ declare x jsonb;y jsonb;begin
 if coalesce(cardinality(g),0) not between 1 and 20 or coalesce(cardinality(r),0) not between 1 and 20 or method not in ('mail','in_person') or length(trim(place)) not between 1 and 1000 then raise exception 'Select items and exchange arrangements'; end if;
 select jsonb_agg(to_jsonb(i) order by i.item) into x from public.ts_inventory(a) i where i.item=any(g);
 select jsonb_agg(to_jsonb(i) order by i.item) into y from public.ts_inventory(b) i where i.item=any(r);
 if coalesce(jsonb_array_length(x),0)<>cardinality(g) or coalesce(jsonb_array_length(y),0)<>cardinality(r) then raise exception 'Items unavailable or duplicated'; end if;
 return jsonb_build_object('items',x||y,'method',method,'arrangements',trim(place),'policy','Independent exchange; no payment, escrow, shipping or authenticity guarantee. Each party inspects or verifies receipt before confirming.'); end $$;
create function public.ts_create(a text,b text,g text[],r text[],method text,place text) returns uuid language plpgsql security definer set search_path='' as $$ declare t uuid; v jsonb;begin
 perform pg_advisory_xact_lock(821001); if not public.ts_can_act(a) or a=b or public.ts_can_act(b) then raise exception 'Invalid trading parties';end if;
 v:=public.ts_terms(a,b,g,r,method,place); insert into public.ts_trades(parties,proposer,terms) values(array[a,b],a,v) returning id into t; insert into public.ts_events(trade_id,actor,kind,detail) values(t,auth.uid(),'proposal',v);return t;end $$;
create function public.ts_list() returns setof public.ts_trades language sql stable security definer set search_path='' as $$ select t.* from public.ts_trades t where public.ts_can_act(t.parties[1]) or public.ts_can_act(t.parties[2]) order by created_at desc limit 200 $$;
create function public.ts_history(t uuid) returns setof public.ts_events language sql stable security definer set search_path='' as $$ select e.* from public.ts_events e join public.ts_trades x on x.id=e.trade_id where e.trade_id=t and (public.ts_can_act(x.parties[1]) or public.ts_can_act(x.parties[2])) order by e.id $$;
create function public.ts_act(t uuid,a text,v integer,action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$ declare x public.ts_trades; other text; z jsonb; k text; token text; result jsonb:='{}';begin
 perform pg_advisory_xact_lock(821001); select * into x from public.ts_trades where id=t for update;
 if x.id is null or not public.ts_can_act(a) or not a=any(x.parties) or x.revision<>v then raise exception 'Access denied or revision changed';end if;
 other:=case when a=x.parties[1] then x.parties[2] else x.parties[1] end;
 if action='counter' and x.status='pending' then
 z:=public.ts_terms(a,other,array(select jsonb_array_elements_text(p->'give')),array(select jsonb_array_elements_text(p->'receive')),p->>'method',p->>'place'); update public.ts_trades set terms=z,revision=revision+1,proposer=a where id=t;
 elsif action='accept' and x.status='pending' and a<>x.proposer then
 for z in select * from jsonb_array_elements(x.terms->'items') loop
 if not exists(select 1 from public.ts_inventory(z->>'owner') i where i.item=z->>'item' and to_jsonb(i)=z) then raise exception 'Inventory changed; submit a counteroffer';end if;
 insert into public.ts_reservations values(z->>'item',t); end loop; update public.ts_trades set status='agreement' where id=t;
 elsif action='sign' and x.status='agreement' and not x.signatures?a and p->>'consent'='true' and length(trim(p->>'name')) between 2 and 150 then
 z:=x.signatures||jsonb_build_object(a,jsonb_build_object('name',trim(p->>'name'),'user',auth.uid(),'time',now(),'revision',v,'hash',encode(sha256(convert_to(x.terms::text,'UTF8')),'hex'))); update public.ts_trades set signatures=z,status=case when z?other then 'exchange' else 'agreement' end where id=t;
 elsif action='credential' and x.status='exchange' and x.terms->>'method'='in_person' and not a=any(x.verified) then
 token:=gen_random_uuid()::text||gen_random_uuid()::text; insert into public.ts_credentials values(t,a,encode(sha256(convert_to(token,'UTF8')),'hex'),now()+interval '5 minutes') on conflict(trade_id,party) do update set digest=excluded.digest,expires_at=excluded.expires_at;return jsonb_build_object('token',token);
 elsif action='verify' and x.status='exchange' and x.terms->>'method'='in_person' then
 delete from public.ts_credentials where trade_id=t and party=other and expires_at>now() and digest=encode(sha256(convert_to(p->>'token','UTF8')),'hex');if not found then raise exception 'Invalid or expired credential';end if; update public.ts_trades set verified=array_append(verified,other) where id=t and not other=any(verified);
 elsif action='confirm' and x.status='exchange' and not a=any(x.confirmations) and (x.terms->>'method'='mail' or cardinality(x.verified)=2) then
 update public.ts_trades set confirmations=array_append(confirmations,a),status=case when other=any(confirmations) then 'completed' else 'exchange' end where id=t;
 -- Completed inventory stays reserved until explicit reconciliation; never silently relist it.
 elsif action='decline' and x.status='pending' then update public.ts_trades set status='declined' where id=t;
 elsif action='dispute' and x.status in ('agreement','exchange') then update public.ts_trades set status='disputed' where id=t;
 elsif action='message' and x.status in ('pending','agreement','exchange','disputed') and length(trim(p->>'text')) between 1 and 2000 then null;
 else raise exception 'Action not permitted';end if;
 insert into public.ts_events(trade_id,actor,kind,detail) values(t,auth.uid(),action,case when action='message' then jsonb_build_object('text',p->>'text') when action='counter' then z else '{}'::jsonb end);return result;end $$;
-- Protect reservations from both the legacy trade engine and inventory editors.
create function public.ts_guard() returns trigger language plpgsql security definer set search_path='' as $$ begin perform pg_advisory_xact_lock(821001); if tg_table_name='collections' then if exists(select 1 from public.ts_reservations r join public.collection_items i on r.item='collector:'||i.id::text where i.collection_id=old.id) then raise exception 'Collection contains reserved items';end if; elsif exists(select 1 from public.ts_reservations where item=(case when tg_table_name='ca_dealer_inventory' then 'dealer:' else 'collector:' end)||old.id::text) then raise exception 'Item reserved in Tradespace';end if; if tg_op='DELETE' then return old;end if;return new;end $$;
create trigger ts_guard_collector before update or delete on public.collection_items for each row execute function public.ts_guard();
create trigger ts_guard_collection before update or delete on public.collections for each row execute function public.ts_guard();
create trigger ts_guard_dealer before update or delete on public.ca_dealer_inventory for each row execute function public.ts_guard();
create function public.ts_legacy_guard() returns trigger language plpgsql security definer set search_path='' as $$ begin perform pg_advisory_xact_lock(821001);if exists(select 1 from public.ts_reservations where item='collector:'||new.item_id::text) then raise exception 'Item reserved in Tradespace';end if;return new;end $$;
create trigger ts_legacy_guard before insert on public.collector_trade_reservations for each row execute function public.ts_legacy_guard();
revoke all on function public.ts_can_act(text),public.ts_inventory(text),public.ts_terms(text,text,text[],text[],text,text),public.ts_browse(text,text),public.ts_create(text,text,text[],text[],text,text),public.ts_list(),public.ts_history(uuid),public.ts_act(uuid,text,integer,text,jsonb),public.ts_guard(),public.ts_legacy_guard() from public,anon,authenticated;
grant execute on function public.ts_browse(text,text),public.ts_create(text,text,text[],text[],text,text),public.ts_list(),public.ts_history(uuid),public.ts_act(uuid,text,integer,text,jsonb) to authenticated;
create function public.ts_lock_statement() returns trigger language plpgsql security definer set search_path='' as $$ begin perform pg_advisory_xact_lock(821001);return null;end $$;
create trigger ts_lock_items before insert or update or delete on public.collection_items for each statement execute function public.ts_lock_statement();
create trigger ts_lock_collections before insert or update or delete on public.collections for each statement execute function public.ts_lock_statement();
create trigger ts_lock_dealers before insert or update or delete on public.ca_dealer_inventory for each statement execute function public.ts_lock_statement();
revoke all on function public.ts_lock_statement() from public,anon,authenticated;
commit;
