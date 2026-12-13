begin;
alter table public.commercial_inquiries add column pro_exchange_context jsonb;
create table public.pro_ebay_settings (
  listing_id uuid primary key references public.directory_listings(id) on delete cascade,
  seller_username text check (seller_username ~ '^[a-zA-Z0-9_.-]{1,64}$'),
  category_id text not null default '64482' check (category_id ~ '^[0-9]{1,12}$'),
  store_url text check (length(store_url) <= 300 and store_url ~ '^https://(www[.])?ebay[.]com/str/[A-Za-z0-9_-]+/?$')
);
create table public.pro_exchange_entries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.directory_listings(id) on delete cascade,
  kind text not null check (kind in ('want','mat')),
  intent text not null check (intent in ('buy','trade','either') and (kind='want' or intent='trade')),
  title text not null check (length(btrim(title)) between 1 and 150),
  details text not null default '' check (length(details)<=1000),
  quantity integer not null default 1 check (quantity between 1 and 9999),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index pro_exchange_entries_listing_idx on public.pro_exchange_entries(listing_id,created_at desc);
alter table public.pro_ebay_settings enable row level security;
alter table public.pro_exchange_entries enable row level security;
revoke all on public.pro_ebay_settings, public.pro_exchange_entries from public, anon, authenticated;
grant select on public.pro_ebay_settings, public.pro_exchange_entries to anon, authenticated;
grant insert, update, delete on public.pro_ebay_settings, public.pro_exchange_entries to authenticated;

create policy pro_ebay_public on public.pro_ebay_settings for select
using (exists(select 1 from public.directory_listings l where l.id=listing_id and l.published and l.pro_public_ready and not l.is_demo));
create policy pro_ebay_manager on public.pro_ebay_settings for all to authenticated
using (public.ca_business_manager(listing_id)) with check (public.ca_business_manager(listing_id));
create policy pro_exchange_public on public.pro_exchange_entries for select
using (active and exists(select 1 from public.directory_listings l where l.id=listing_id and l.published and l.pro_public_ready and not l.is_demo));
create policy pro_exchange_manager on public.pro_exchange_entries for all to authenticated
using (public.ca_business_manager(listing_id)) with check (public.ca_business_manager(listing_id));

create function public.ca_pro_exchange_offer(l uuid, wanted uuid, offered_by_dealer uuid, kind text, body text, items uuid[], photo text, backs jsonb)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  want public.pro_exchange_entries%rowtype;
  mat public.pro_exchange_entries%rowtype;
  context text;
  thread uuid;
begin
  if kind is null or kind not in ('sell','trade') or coalesce(cardinality(items),0)=0 then
    raise exception 'Choose a buy or trade offer and at least one item from your collection';
  end if;
  if not exists(select 1 from public.directory_listings d where d.id=l and d.published and d.pro_public_ready and not d.is_demo) then
    raise exception 'This location is unavailable';
  end if;
  if wanted is null and offered_by_dealer is null then raise exception 'Choose an active want or Trademat item'; end if;
  if wanted is not null then
    select * into want from public.pro_exchange_entries e
      where e.id=wanted and e.listing_id=l and e.active and e.kind='want' for share;
    if not found or (kind='sell' and want.intent='trade') or (kind='trade' and want.intent='buy')
      then raise exception 'This Want List entry no longer accepts that offer'; end if;
  end if;
  if offered_by_dealer is not null then
    select * into mat from public.pro_exchange_entries e
      where e.id=offered_by_dealer and e.listing_id=l and e.active and e.kind='mat' for share;
    if not found or kind<>'trade' then raise exception 'This Trademat item is unavailable for the offer'; end if;
  end if;
  context:=concat_ws(E'\n',case when want.id is not null then 'Want List: '||want.title end,
    case when mat.id is not null then 'Requested Trademat item: '||mat.title end);
  thread:=public.ca_pro_inquiry(l,kind,context||E'\n\n'||coalesce(body,''),items,photo,backs);
  update public.commercial_inquiries
  set pro_exchange_context=jsonb_strip_nulls(jsonb_build_object(
    'want',case when want.id is not null then jsonb_build_object('title',want.title,'details',want.details,'quantity',want.quantity) end,
    'mat',case when mat.id is not null then jsonb_build_object('title',mat.title,'details',mat.details,'quantity',mat.quantity) end
  ))
  where id=thread;
  return thread;
end;
$$;
revoke all on function public.ca_pro_exchange_offer(uuid,uuid,uuid,text,text,uuid[],text,jsonb) from public, anon;
grant execute on function public.ca_pro_exchange_offer(uuid,uuid,uuid,text,text,uuid[],text,jsonb) to authenticated;
commit;
