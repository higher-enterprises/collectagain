begin;

alter table public.directory_listings
  add column capabilities text[] not null default '{}'
    check (capabilities <@ array['buy','sell','trade','consign','appraise','grade']),
  add column business_policies text not null default '' check (length(business_policies)<=4000),
  add column buying_now text not null default '' check (length(buying_now)<=4000),
  add column buying_updated_at timestamptz,
  add column marketplace_handles text[] not null default '{}' check (cardinality(marketplace_handles)<=20);

alter table public.commercial_inquiries add column intent text not null default 'general'
  check (intent in ('general','buy','sell','trade','consign','appraise','grade'));
alter table public.commercial_messages
  add column item_id uuid,
  add column attachment text;

create table public.pro_inquiry_items (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references public.commercial_inquiries on delete cascade,
  source_item_id uuid not null,
  details jsonb not null,
  image_path text,
  back_image_path text,
  unique(inquiry_id,source_item_id),
  unique(inquiry_id,id)
);
alter table public.commercial_messages add foreign key (inquiry_id,item_id)
  references public.pro_inquiry_items(inquiry_id,id) on delete cascade;

create table public.pro_offers (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references public.commercial_inquiries on delete cascade,
  sender_id uuid not null references public.profiles,
  terms jsonb not null,
  status text not null default 'proposed'
    check (status in ('proposed','superseded','accepted','declined','completed')),
  chosen text,
  created_at timestamptz not null default now()
);
create unique index pro_offer_active on public.pro_offers(inquiry_id)
  where status in ('proposed','accepted','completed');

create table public.pro_reviews (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.directory_listings on delete cascade,
  author_id uuid not null references public.profiles on delete cascade,
  experience text not null check (experience in ('visit','buy','sell','trade','consign','appraise','grade')),
  rating int not null check (rating between 1 and 5),
  body text not null check (length(btrim(body)) between 1 and 2000),
  business_reply text check (length(business_reply)<=2000),
  transaction_verified boolean not null default false,
  created_at timestamptz not null default now(),
  unique(listing_id,author_id)
);
create table public.pro_corrections (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.directory_listings on delete cascade,
  author_id uuid not null references public.profiles on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index pro_corrections_listing on public.pro_corrections(listing_id,created_at desc);

alter table public.pro_inquiry_items enable row level security;
alter table public.pro_offers enable row level security;
alter table public.pro_reviews enable row level security;
alter table public.pro_corrections enable row level security;
revoke all on public.pro_inquiry_items,public.pro_offers,public.pro_reviews,public.pro_corrections from public,anon,authenticated;
grant select on public.pro_inquiry_items,public.pro_offers,public.pro_reviews,public.pro_corrections to authenticated;
create policy pro_item_read on public.pro_inquiry_items for select to authenticated using (public.ca_inquiry_access(inquiry_id));
create policy pro_offer_read on public.pro_offers for select to authenticated using (public.ca_inquiry_access(inquiry_id));
create policy pro_review_read on public.pro_reviews for select to authenticated using (
  exists(select 1 from public.directory_listings d where d.id=listing_id and d.published and not d.is_demo)
);
create policy pro_correction_read on public.pro_corrections for select to authenticated using (
  author_id=auth.uid() or public.ca_business_manager(listing_id)
);
create policy pro_shared_cloudinary on public.collector_media_assets for select to authenticated using (
  exists(select 1 from public.pro_inquiry_items i where 'cloudinary:'||collector_media_assets.id::text in (i.image_path,i.back_image_path))
  or exists(select 1 from public.commercial_messages m where m.attachment='cloudinary:'||collector_media_assets.id::text)
);
create policy pro_shared_storage on storage.objects for select to authenticated using (
  bucket_id='collector-media' and exists(select 1 from public.pro_inquiry_items i where i.image_path=objects.name)
);

create function public.ca_pro_contactable(l uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.commercial_representatives r join public.directory_listings d on d.id=r.listing_id
   where d.id=l and d.published and not d.is_demo)
$$;

create function public.ca_pro_profile_save(l uuid, caps text[], specs text[], policies text, buying text, handles text[])
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.ca_business_manager(l) then raise exception 'Manager required'; end if;
 if cardinality(specs)>30 or exists(select 1 from unnest(specs) x where length(x)>100)
   or cardinality(caps)<>(select count(distinct x) from unnest(caps) x)
   or exists(select 1 from unnest(handles) x where x !~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,254}$')
 then raise exception 'Invalid specialties or Marketplace handles'; end if;
 update public.directory_listings set capabilities=caps,specialties=specs,business_policies=btrim(policies),
   buying_now=btrim(buying),marketplace_handles=handles,
   buying_updated_at=case when buying_now is distinct from btrim(buying) then now() else buying_updated_at end
 where id=l;
end $$;

create function public.ca_pro_inquiry(l uuid, kind text, body text, items uuid[], photo text, backs jsonb default '{}')
returns uuid language plpgsql security definer set search_path='' as $$
declare thread uuid; message uuid; saved int; viewer uuid:=auth.uid();
begin
 if viewer is null then raise exception 'Sign in required'; end if;
 if exists(select 1 from public.commercial_representatives r where r.listing_id=l and r.user_id=viewer)
 then raise exception 'Choose a business you do not represent'; end if;
 if cardinality(items)>25 then raise exception 'Share up to 25 items'; end if;
 if backs is null or jsonb_typeof(backs)<>'object' or octet_length(backs::text)>5000
 then raise exception 'Invalid back photos'; end if;
 if exists(select 1 from jsonb_each_text(backs) b
   where not exists(select 1 from unnest(items) x where x::text=b.key)
      or not exists(select 1 from public.collector_media_assets a where a.owner_id=viewer and b.value='cloudinary:'||a.id::text))
 then raise exception 'Back photos must belong to selected items and be owned by you'; end if;
 if photo is not null and not exists(select 1 from public.collector_media_assets a where a.owner_id=viewer and photo='cloudinary:'||a.id::text)
 then raise exception 'Photo not owned by you'; end if;
 thread:=public.ca_inquiry_create(l,null,body);
 update public.commercial_inquiries set intent=kind where id=thread;
 insert into public.pro_inquiry_items(inquiry_id,source_item_id,details,image_path,back_image_path)
 select thread,i.id,jsonb_strip_nulls(jsonb_build_object('name',i.name,'category',i.category,'year',i.year,
    'manufacturer',i.manufacturer,'condition',i.condition,'grade',i.grade,'description',i.description,
    'attributes',(to_jsonb(i)->'instance_attributes')-'acquired_on','catalog_id',to_jsonb(i)->'catalog_id')),
    case when exists(select 1 from public.collector_media_assets a where a.owner_id=viewer and i.image_url='cloudinary:'||a.id::text)
      or split_part(i.image_url,'/',1)=viewer::text then i.image_url end, backs->>i.id::text
 from public.collection_items i join public.collections c on c.id=i.collection_id
 where c.owner_id=viewer and i.id=any(items);
 get diagnostics saved = row_count;
 if saved<>coalesce(cardinality(items),0) then raise exception 'Choose distinct items from your own collection'; end if;
 if photo is not null then
   select m.id into message from public.commercial_messages m where m.inquiry_id=thread;
   update public.commercial_messages set attachment=photo where id=message;
 end if;
 return thread;
end $$;

create function public.ca_pro_item_message(i uuid, item uuid, body text, photo text)
returns uuid language plpgsql security definer set search_path='' as $$
declare m uuid;
begin
 if not public.ca_inquiry_access(i) then raise exception 'Access denied'; end if;
 if not exists(select 1 from public.pro_inquiry_items x where x.inquiry_id=i and x.id=item)
 then raise exception 'Item unavailable'; end if;
 if photo is not null and not exists(select 1 from public.collector_media_assets a where a.owner_id=auth.uid() and photo='cloudinary:'||a.id::text)
 then raise exception 'Photo not owned by you'; end if;
 m:=public.ca_inquiry_send(i,body);
 update public.commercial_messages set item_id=item,attachment=photo where id=m;
 return m;
end $$;

create function public.ca_pro_offer(i uuid, terms jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare q public.commercial_inquiries%rowtype; o uuid; line jsonb; handle text; amount text; has_items boolean; has_offer boolean:=false;
begin
 if not public.ca_inquiry_access(i) then raise exception 'Access denied'; end if;
 select * into q from public.commercial_inquiries where id=i for update;
 if q.listing_id is null or q.status='resolved' then raise exception 'Inquiry closed'; end if;
 if q.customer_id=auth.uid() and not exists(select 1 from public.pro_offers p where p.inquiry_id=i and p.status='proposed' and p.sender_id<>auth.uid())
 then raise exception 'A business offer is required before you counter'; end if;
 if exists(select 1 from public.pro_offers p where p.inquiry_id=i and p.status in ('accepted','completed'))
 then raise exception 'Terms already accepted'; end if;
 if terms is null or jsonb_typeof(terms)<>'object' or octet_length(terms::text)>20000
    or coalesce(jsonb_typeof(terms->'lines'),'')<>'object' or length(coalesce(terms->>'note',''))>2000
    or coalesce(jsonb_typeof(terms->'trade'),'')<>'array' or jsonb_array_length(terms->'trade')>20
    or length(coalesce(terms->>'visit_location',''))>250
    or (terms ? 'inspection_required' and jsonb_typeof(terms->'inspection_required')<>'boolean')
 then raise exception 'Invalid response'; end if;
 if terms->>'visit_at' is not null then
   if length(terms->>'visit_at')>32 or not isfinite((terms->>'visit_at')::timestamptz)
   then raise exception 'Invalid visit time'; end if;
 end if;
 has_items:=exists(select 1 from public.pro_inquiry_items x where x.inquiry_id=i);
 has_offer:=not has_items and terms->>'cash' is not null;
 for line in select jsonb_build_object('id',key,'line',value) from jsonb_each(terms->'lines') loop
   if not exists(select 1 from public.pro_inquiry_items x where x.inquiry_id=i and x.id::text=line->>'id')
      or coalesce(line->'line'->>'decision','') not in ('offer','photo','pass','inspect')
      or length(coalesce(line->'line'->>'note',''))>500 then raise exception 'Invalid item response'; end if;
   has_offer:=has_offer or line->'line'->>'decision'='offer';
   amount:=line->'line'->>'cash';
   if amount is not null and (amount !~ '^[0-9]{1,6}(\.[0-9]{1,2})?$' or line->'line'->>'decision'<>'offer')
     then raise exception 'Invalid item amount'; end if;
 end loop;
 for amount in select v from (values(terms->>'cash'),(terms->>'credit'),(terms->>'trade_cash')) t(v) where v is not null loop
   if amount !~ '^[0-9]{1,6}(\.[0-9]{1,2})?$' then raise exception 'Invalid offer amount'; end if;
 end loop;
 if terms->>'trade_cash' is not null and jsonb_array_length(terms->'trade')=0 then raise exception 'Choose a trade item before adding cash'; end if;
 for handle in select jsonb_array_elements_text(terms->'trade') loop
   if not exists(select 1 from public.directory_listings d where d.id=q.listing_id and handle=any(d.marketplace_handles))
   then raise exception 'Marketplace item unavailable for this business'; end if;
 end loop;
 if not has_items then has_offer:=terms->>'cash' is not null or terms->>'credit' is not null or jsonb_array_length(terms->'trade')>0; end if;
 if not has_offer and (terms->>'cash' is not null or terms->>'credit' is not null or jsonb_array_length(terms->'trade')>0)
   then raise exception 'Select which items the offer covers'; end if;
 if not has_offer and terms->'lines'='{}'::jsonb and nullif(btrim(terms->>'note'),'') is null and terms->>'visit_at' is null
   then raise exception 'Add an item decision or a message'; end if;
 if has_offer and terms->>'cash' is null and terms->>'credit' is null and jsonb_array_length(terms->'trade')=0
   and (not exists(select 1 from jsonb_each(terms->'lines') where value->>'decision'='offer')
        or exists(select 1 from jsonb_each(terms->'lines') where value->>'decision'='offer' and value->>'cash' is null))
   then raise exception 'Add a total, trade item, or amount for every selected item'; end if;
 update public.pro_offers set status='superseded' where inquiry_id=i and status='proposed';
 insert into public.pro_offers(inquiry_id,sender_id,terms,status)
 values(i,auth.uid(),terms,case when has_offer then 'proposed' else 'superseded' end) returning id into o;
 perform public.ca_inquiry_send(i,case when has_offer then 'Sent an offer.' else 'Sent a collection review.' end);
 return o;
end $$;

create function public.ca_pro_offer_action(o uuid, action text, option text)
returns void language plpgsql security definer set search_path='' as $$
declare p public.pro_offers%rowtype; q public.commercial_inquiries%rowtype;
begin
 select * into p from public.pro_offers where id=o;
 if not found or not public.ca_inquiry_access(p.inquiry_id) then raise exception 'Access denied'; end if;
 select * into q from public.commercial_inquiries where id=p.inquiry_id for update;
 select * into p from public.pro_offers where id=o;
 if action in ('accepted','declined') then
   if p.status<>'proposed' or p.sender_id=auth.uid() or q.status='resolved' or
      (p.sender_id<>q.customer_id and q.customer_id<>auth.uid()) then raise exception 'Offer unavailable'; end if;
   if action='accepted' and not (coalesce(option='cash' and (p.terms->>'cash' is not null
       or (exists(select 1 from jsonb_each(p.terms->'lines') where value->>'decision'='offer')
           and not exists(select 1 from jsonb_each(p.terms->'lines') where value->>'decision'='offer' and value->>'cash' is null))),false)
       or coalesce(option='credit' and p.terms->>'credit' is not null,false)
       or coalesce(option='trade' and jsonb_array_length(p.terms->'trade')>0,false))
   then raise exception 'Choose an offered option'; end if;
 elsif action='completed' then
   if p.status<>'accepted' or q.customer_id=auth.uid() then raise exception 'Business must confirm an accepted exchange'; end if;
   update public.commercial_inquiries set status='resolved' where id=q.id;
 else raise exception 'Invalid action';
 end if;
 update public.pro_offers set status=action,chosen=case when action='accepted' then option else chosen end where id=o;
 perform public.ca_inquiry_send(q.id,'Offer '||action||'.');
end $$;

create function public.ca_pro_feedback(l uuid, kind text, stars int, comment text)
returns void language plpgsql security definer set search_path='' as $$
declare viewer uuid:=auth.uid();
begin
 if viewer is null or not exists(select 1 from public.directory_listings d where d.id=l and d.published and not d.is_demo)
 then raise exception 'Business unavailable'; end if;
 if exists(select 1 from public.commercial_representatives r where r.listing_id=l and r.user_id=viewer)
 then raise exception 'Representatives can reply to reviews'; end if;
 insert into public.pro_reviews(listing_id,author_id,experience,rating,body,transaction_verified)
 values(l,viewer,kind,stars,btrim(comment),exists(
   select 1 from public.pro_offers p join public.commercial_inquiries q on q.id=p.inquiry_id
   where q.listing_id=l and q.customer_id=viewer and q.intent=kind and p.status='completed'))
 on conflict(listing_id,author_id) do update set experience=excluded.experience,rating=excluded.rating,
   body=excluded.body,transaction_verified=excluded.transaction_verified;
end $$;

create function public.ca_pro_review_reply(r uuid, comment text)
returns void language plpgsql security definer set search_path='' as $$
begin
 update public.pro_reviews v set business_reply=btrim(comment) where v.id=r and public.ca_business_manager(v.listing_id);
 if not found then raise exception 'Manager required'; end if;
end $$;

create function public.ca_pro_correction(l uuid, comment text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.directory_listings d where d.id=l and d.published and not d.is_demo)
 then raise exception 'Business unavailable'; end if;
 insert into public.pro_corrections(listing_id,author_id,body) values(l,auth.uid(),btrim(comment));
end $$;

create function public.ca_pro_gallery(l uuid, photos text[])
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.ca_business_manager(l) then raise exception 'Manager required'; end if;
 if photos is null or cardinality(photos)>20 or exists(select 1 from unnest(photos) x where x !~ '^https?://' or length(x)>1000)
 then raise exception 'Use up to 20 public HTTPS or HTTP image URLs'; end if;
 perform 1 from public.directory_listings d where d.id=l for update;
 delete from public.directory_photos where listing_id=l;
 insert into public.directory_photos(listing_id,url,position)
 select l,url,position-1 from unnest(photos) with ordinality p(url,position);
end $$;

create function public.ca_pro_event(l uuid, title text, starts timestamptz, description text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.ca_business_manager(l) then raise exception 'Manager required'; end if;
 if length(btrim(coalesce(title,''))) not between 1 and 150 or starts is null or length(description)>2000
 then raise exception 'Invalid event'; end if;
 insert into public.directory_events(listing_id,title,starts_at,description,published)
 values(l,btrim(title),starts,btrim(description),true);
end $$;

create function public.ca_pro_event_unpublish(l uuid, e uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.ca_business_manager(l) then raise exception 'Manager required'; end if;
 update public.directory_events set published=false where listing_id=l and id=e;
end $$;

revoke all on function public.ca_pro_gallery(uuid,text[]),public.ca_pro_event(uuid,text,timestamptz,text),
 public.ca_pro_event_unpublish(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ca_pro_gallery(uuid,text[]),public.ca_pro_event(uuid,text,timestamptz,text),
 public.ca_pro_event_unpublish(uuid,uuid) to authenticated;

revoke all on function public.ca_pro_contactable(uuid),public.ca_pro_profile_save(uuid,text[],text[],text,text,text[]),
 public.ca_pro_inquiry(uuid,text,text,uuid[],text,jsonb),public.ca_pro_item_message(uuid,uuid,text,text),
 public.ca_pro_offer(uuid,jsonb),public.ca_pro_offer_action(uuid,text,text), public.ca_pro_feedback(uuid,text,int,text),
 public.ca_pro_review_reply(uuid,text),public.ca_pro_correction(uuid,text) from public,anon,authenticated;
grant execute on function public.ca_pro_contactable(uuid),public.ca_pro_profile_save(uuid,text[],text[],text,text,text[]),
 public.ca_pro_inquiry(uuid,text,text,uuid[],text,jsonb),public.ca_pro_item_message(uuid,uuid,text,text),
 public.ca_pro_offer(uuid,jsonb),public.ca_pro_offer_action(uuid,text,text), public.ca_pro_feedback(uuid,text,int,text),
 public.ca_pro_review_reply(uuid,text),public.ca_pro_correction(uuid,text) to authenticated;
commit;
