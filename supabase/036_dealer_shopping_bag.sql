begin;
create table public.dealer_bag_carts (
 id uuid primary key default gen_random_uuid(),
 bag_id uuid not null,
 listing_id uuid not null references public.directory_listings on delete restrict,
 shop_domain text not null,
 shopify_cart_id text,
 status text not null default 'active' check(status in ('active','checkout','ordered','unavailable')),
 mutation_key uuid,
 mutation_until timestamptz,
 order_id text,
 order_payment_status text,
 ordered_at timestamptz,
 created_at timestamptz not null default now()
);
create unique index dealer_bag_open_cart on public.dealer_bag_carts(bag_id,listing_id) where status='active';
create unique index dealer_bag_order on public.dealer_bag_carts(shop_domain,order_id) where order_id is not null;
create index dealer_bag_sections on public.dealer_bag_carts(bag_id,created_at);
alter table public.dealer_bag_carts enable row level security;
revoke all on public.dealer_bag_carts from public,anon,authenticated;
grant select,insert,update on public.dealer_bag_carts to service_role;

create function public.ca_dealer_bag_order(cart_reference uuid,shop text,shop_order text,payment_status text)
returns void language plpgsql security invoker set search_path='' as $$
begin
 update public.dealer_bag_carts
 set status='ordered',order_id=shop_order,order_payment_status=payment_status,ordered_at=now(),
     mutation_key=null,mutation_until=null
 where id=cart_reference and shop_domain=shop and status in ('checkout','unavailable')
   and shopify_cart_id is not null and order_id is null;
 update public.dealer_bag_carts set order_payment_status='paid'
 where payment_status='paid' and id=cart_reference and shop_domain=shop
   and order_id=shop_order and status='ordered';
end $$;
revoke all on function public.ca_dealer_bag_order(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.ca_dealer_bag_order(uuid,text,text,text) to service_role;
commit;
