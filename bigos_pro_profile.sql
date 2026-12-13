begin;
do $bigos$
declare
  business uuid;
  location uuid;
  street constant text := '6518 Lonetree Boulevard Suite #1057';
  manager_email text := null; -- Optional: enter your existing Collect Again sign-in email.
  manager_id uuid;
  logo_url constant text := '/images/pros/logos/bigos-collectibles.png';
  test_handle constant text := '1998-sage-silver-robert-traylor-a44-52-400';
begin
  perform pg_advisory_xact_lock(hashtextextended('bigos-collectibles',0));
  select id into business from public.directory_listings where slug='bigos-collectibles' for update;
  if business is not null and exists (
    select 1 from public.directory_listings where id=business and lower(name)<>lower('Big O''s Collectibles')
  ) then
    raise exception 'The Big O''s slug belongs to a different listing';
  end if;

  if business is null then
    insert into public.directory_listings(slug,name,category,specialties,city,region,postal_code,phone,website_url,email,image_url,published,pro_public_ready)
    values('bigos-collectibles','Big O''s Collectibles','Sports Card Shops',array['Sports Cards','Sports Memorabilia'],'Rocklin','CA','95765',
      '(657) 452-1703','https://www.bigoscollectibles.com','bigo@bigoscollectibles.com',logo_url,true,true)
    returning id into business;
  else
    update public.directory_listings set
      category='Sports Card Shops',specialties=array['Sports Cards','Sports Memorabilia'],
      phone='(657) 452-1703',website_url='https://www.bigoscollectibles.com',email='bigo@bigoscollectibles.com',
      published=true,pro_public_ready=true,image_url=logo_url,
      latitude=case when exists(select 1 from public.directory_locations where listing_id=business and address=street
        and city='Rocklin' and region='CA' and postal_code='95765') then latitude end,
      longitude=case when exists(select 1 from public.directory_locations where listing_id=business and address=street
        and city='Rocklin' and region='CA' and postal_code='95765') then longitude end,
      city='Rocklin',region='CA',postal_code='95765'
    where id=business;
  end if;

  select id into location from public.directory_locations where listing_id=business
    and address=street and city='Rocklin' and region='CA' and postal_code='95765'
    order by id limit 1;
  if location is null then
    select id into location from public.directory_locations where listing_id=business order by (address is null),id limit 1;
    if location is null then
      insert into public.directory_locations(listing_id,address,city,region,postal_code,country)
      values(business,street,'Rocklin','CA','95765','US');
    else
      update public.directory_locations set address=street,city='Rocklin',region='CA',postal_code='95765',
        country='US',latitude=null,longitude=null where id=location;
    end if;
  end if;

  update public.directory_listings set marketplace_handles=array_append(marketplace_handles,test_handle)
  where id=business and cardinality(marketplace_handles)<20 and not (test_handle=any(marketplace_handles));

  if manager_email is not null then
    select p.id into strict manager_id from auth.users u join public.profiles p on p.id=u.id
      where lower(u.email)=lower(manager_email);
    if exists(select 1 from public.commercial_representatives where listing_id=business and role='manager' and user_id<>manager_id) then
      raise exception 'Big O''s already has a different manager. Verify access before changing it.';
    end if;
    insert into public.commercial_representatives(listing_id,user_id,role)
      values(business,manager_id,'manager') on conflict do nothing;
    update public.commercial_representatives set role='manager' where listing_id=business and user_id=manager_id;
  end if;
end
$bigos$;
commit;

select slug, name, pro_public_ready, marketplace_handles
from public.directory_listings
where slug='bigos-collectibles';
