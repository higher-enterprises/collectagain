begin;

create table if not exists public.dealer_shopify_connections (
  listing_id uuid primary key references public.directory_listings(id) on delete cascade,
  domain text not null check (domain ~ '^[a-z0-9][a-z0-9-]{0,62}[.]myshopify[.]com$'),
  token text not null check (length(token) between 1 and 512),
  private_token boolean not null default false,
  webhook_secret text check (length(webhook_secret) between 1 and 512),
  checkout_host text check (checkout_host ~ '^[a-z0-9-]+([.][a-z0-9-]+)+$' and length(checkout_host) <= 253)
);
create index if not exists dealer_shopify_connections_domain_idx on public.dealer_shopify_connections(domain);
alter table public.dealer_shopify_connections enable row level security;
revoke all on public.dealer_shopify_connections from public, anon, authenticated;
grant select on public.dealer_shopify_connections to service_role;

create or replace function public.ca_dealer_shopify_settings(l uuid)
returns table(domain text, private_token boolean, webhook_configured boolean, checkout_host text)
language plpgsql security definer set search_path = ''
as $$
begin
  if public.ca_business_manager(l) is distinct from true then raise exception 'Manager required'; end if;
  return query select c.domain, c.private_token, c.webhook_secret is not null, c.checkout_host
    from public.dealer_shopify_connections c where c.listing_id = l;
end;
$$;

create or replace function public.ca_dealer_shopify_save(
  l uuid, shop text, storefront_token text, use_private_token boolean, signing_secret text, custom_checkout_host text
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  saved public.dealer_shopify_connections%rowtype;
begin
  perform 1 from public.commercial_representatives
    where listing_id = l and user_id = auth.uid() and role = 'manager' for share;
  if not found then raise exception 'Manager required'; end if;
  perform 1 from public.directory_listings where id = l for update;
  select * into saved from public.dealer_shopify_connections where listing_id = l;
  shop := lower(btrim(shop));
  storefront_token := nullif(btrim(storefront_token), '');
  signing_secret := nullif(btrim(signing_secret), '');
  if saved.domain = shop then
    if saved.private_token = use_private_token then
      storefront_token := coalesce(storefront_token, saved.token);
    end if;
    signing_secret := coalesce(signing_secret, saved.webhook_secret);
  end if;
  if storefront_token is null then raise exception 'Enter the Storefront access token'; end if;
  insert into public.dealer_shopify_connections(listing_id, domain, token, private_token, webhook_secret, checkout_host)
  values (l, shop, storefront_token, use_private_token, signing_secret, nullif(lower(btrim(custom_checkout_host)), ''))
  on conflict (listing_id) do update set domain=excluded.domain, token=excluded.token,
    private_token=excluded.private_token, webhook_secret=excluded.webhook_secret, checkout_host=excluded.checkout_host;
end;
$$;

create or replace function public.ca_dealer_shopify_disconnect(l uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.commercial_representatives
    where listing_id = l and user_id = auth.uid() and role = 'manager' for share;
  if not found then raise exception 'Manager required'; end if;
  perform 1 from public.directory_listings where id = l for update;
  delete from public.dealer_shopify_connections where listing_id = l;
end;
$$;

revoke all on function public.ca_dealer_shopify_settings(uuid), public.ca_dealer_shopify_save(uuid,text,text,boolean,text,text),
  public.ca_dealer_shopify_disconnect(uuid) from public, anon, authenticated;
grant execute on function public.ca_dealer_shopify_settings(uuid), public.ca_dealer_shopify_save(uuid,text,text,boolean,text,text),
  public.ca_dealer_shopify_disconnect(uuid) to authenticated;
commit;
