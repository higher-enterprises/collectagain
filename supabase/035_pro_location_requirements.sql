begin;
alter table public.directory_listings
 add column location_type text check(location_type in ('storefront','home_based','online_only')),
 add column visit_mode text check(visit_mode in ('posted_hours','appointment_only')),
 add column public_hours text not null default '',
 add column pro_public_ready boolean not null default false,
 add column appointment_booking_enabled boolean not null default false;

alter table public.commercial_inquiries drop constraint commercial_inquiries_intent_check;
alter table public.commercial_inquiries add constraint commercial_inquiries_intent_check
 check(intent in ('general','buy','sell','trade','consign','appraise','grade','appointment'));

create function public.ca_pro_validate_location(p jsonb) returns void
language plpgsql immutable set search_path='' as $$
begin
 if coalesce(p->>'type','') not in ('storefront','home_based','online_only')
    or coalesce(p->>'visit','') not in ('posted_hours','appointment_only')
    or length(btrim(coalesce(p->>'address',''))) not between 5 and 250
    or length(btrim(coalesce(p->>'city',''))) not between 1 and 100
    or coalesce(p->>'state','') !~ '^[A-Z]{2}$'
    or coalesce(p->>'zip','') !~ '^[0-9]{5}(-[0-9]{4})?$'
    or coalesce(p->>'phone','') !~ '^[+0-9(). -]{10,30}$'
    or length(regexp_replace(coalesce(p->>'phone',''),'[^0-9]','','g')) not between 10 and 11
    or length(btrim(coalesce(p->>'hours','')))>1000
    or (p->>'visit'='posted_hours' and length(btrim(coalesce(p->>'hours','')))<3)
 then raise exception 'Business type, full public address, phone and visit availability are required'; end if;
 if p->>'type'='home_based' and coalesce(p->>'address','') ~* '^\s*(p\.?\s*o\.?\s*box|post office box)' then
   raise exception 'A Home-Based Dealer must use its actual street address';
 end if;
 if p->>'confirmed' is distinct from 'true' then raise exception 'Confirm these details are public'; end if;
end $$;

create function public.ca_pro_location_save(l uuid,p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare current_place public.directory_locations%rowtype; same_address boolean;
begin
 if not public.ca_business_manager(l) then raise exception 'Manager required'; end if;
 perform public.ca_pro_validate_location(p);
 perform 1 from public.directory_listings where id=l for update;
 select * into current_place from public.directory_locations where listing_id=l
   order by (address is null),id limit 1 for update;
 same_address := current_place.id is not null and
   lower(btrim(coalesce(current_place.address,'')))=lower(btrim(p->>'address')) and
   lower(btrim(coalesce(current_place.city,'')))=lower(btrim(p->>'city')) and
   current_place.region=p->>'state' and current_place.postal_code=p->>'zip';
 if current_place.id is null then
   insert into public.directory_locations(listing_id,address,city,region,postal_code,country)
   values(l,btrim(p->>'address'),btrim(p->>'city'),p->>'state',p->>'zip','US');
 else
   update public.directory_locations set address=btrim(p->>'address'),city=btrim(p->>'city'),
     region=p->>'state',postal_code=p->>'zip',country='US',
     latitude=case when same_address then latitude end,longitude=case when same_address then longitude end
   where id=current_place.id;
 end if;
 update public.directory_listings set location_type=p->>'type',visit_mode=p->>'visit',
   public_hours=case when p->>'visit'='posted_hours' then btrim(p->>'hours') else '' end,
   phone=btrim(p->>'phone'),city=btrim(p->>'city'),region=p->>'state',postal_code=p->>'zip',
   online_only=p->>'type'='online_only',pro_public_ready=true,
   latitude=case when same_address then latitude end,longitude=case when same_address then longitude end
 where id=l;
end $$;

create function public.ca_pro_claim_candidates(q text)
returns table(slug text,name text,city text,region text)
language sql stable security definer set search_path='' as $$
 select d.slug,d.name,d.city,d.region from public.directory_listings d
 where auth.uid() is not null and d.published and not d.is_demo
   and length(btrim(q)) between 2 and 100
   and strpos(lower(d.name),lower(btrim(q)))>0
 order by d.name,d.id limit 20
$$;

create function public.ca_pro_appointment(l uuid,preferred timestamptz,note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
 if not exists(select 1 from public.directory_listings d where d.id=l and d.published and
    d.pro_public_ready and not d.online_only and d.appointment_booking_enabled)
 then raise exception 'Appointment requests are unavailable'; end if;
 if preferred is null or not isfinite(preferred) or preferred<=now()
    or length(btrim(coalesce(note,''))) not between 1 and 2000
 then raise exception 'Choose a future time and include a note'; end if;
 if exists(select 1 from public.commercial_representatives r where r.listing_id=l and r.user_id=auth.uid())
 then raise exception 'Choose a business you do not represent'; end if;
 t:=public.ca_inquiry_create(l,null,'Requested appointment time: '||
   to_char(preferred at time zone 'UTC','YYYY-MM-DD HH24:MI')||' UTC'||chr(10)||chr(10)||btrim(note));
 update public.commercial_inquiries set intent='appointment' where id=t;
 return t;
end $$;

create table public.pro_service_requests (
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.directory_listings on delete cascade,
 kind text not null check(kind in ('booking','regus')),
 requested_by uuid not null references public.profiles on delete cascade,
 created_at timestamptz not null default now(),
 unique(listing_id,kind)
);
alter table public.pro_service_requests enable row level security;
revoke all on public.pro_service_requests from public,anon,authenticated;
grant select on public.pro_service_requests to authenticated;
create policy pro_service_request_read on public.pro_service_requests for select to authenticated
 using (public.ca_business_manager(listing_id));

create function public.ca_pro_service_request(l uuid, service text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.ca_business_manager(l) then raise exception 'Manager required'; end if;
 if service='regus' and not exists(select 1 from public.directory_listings where id=l and location_type='home_based')
 then raise exception 'Regus workspace requests are available for Home-Based Dealers'; end if;
 insert into public.pro_service_requests(listing_id,kind,requested_by) values(l,service,auth.uid())
 on conflict(listing_id,kind) do nothing;
end $$;

create function public.ca_pro_apply(p jsonb,evidence text) returns text
language plpgsql security definer set search_path='' as $$
declare l uuid; address_key text; n text:=btrim(coalesce(p->>'name',''));
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 perform public.ca_pro_validate_location(p);
 if length(n) not between 1 and 150 or length(btrim(coalesce(p->>'category',''))) not between 1 and 100
    or length(btrim(coalesce(evidence,''))) not between 1 and 2000
 then raise exception 'Business name, category and evidence are required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if (select count(*) from public.business_claims where claimant_id=auth.uid() and status='pending')>=3
 then raise exception 'Please wait for your pending applications to be reviewed'; end if;
 if exists(select 1 from public.directory_listings d where lower(d.name)=lower(n) and d.postal_code=p->>'zip' and not d.is_demo)
 then raise exception 'A listing already exists at this ZIP. Search for it to submit a claim.'; end if;
 address_key:=trim(both '-' from regexp_replace(lower(n),'[^a-z0-9]+','-','g'))||'-'||left(gen_random_uuid()::text,12);
 insert into public.directory_listings(slug,name,category,city,region,postal_code,phone,location_type,visit_mode,
  public_hours,online_only,pro_public_ready,published)
 values(address_key,n,btrim(p->>'category'),btrim(p->>'city'),p->>'state',p->>'zip',btrim(p->>'phone'),
  p->>'type',p->>'visit',case when p->>'visit'='posted_hours' then btrim(p->>'hours') else '' end,
  p->>'type'='online_only',true,false) returning id into l;
 insert into public.directory_locations(listing_id,address,city,region,postal_code,country)
 values(l,btrim(p->>'address'),btrim(p->>'city'),p->>'state',p->>'zip','US');
 insert into public.business_claims(listing_id,claimant_id,evidence) values(l,auth.uid(),btrim(evidence));
 return address_key;
end $$;

revoke all on function public.ca_pro_apply(jsonb,text),public.ca_pro_service_request(uuid,text) from public,anon,authenticated;
grant execute on function public.ca_pro_apply(jsonb,text),public.ca_pro_service_request(uuid,text) to authenticated;

revoke all on function public.ca_pro_validate_location(jsonb),public.ca_pro_location_save(uuid,jsonb),
 public.ca_pro_claim_candidates(text),public.ca_pro_appointment(uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.ca_pro_location_save(uuid,jsonb),public.ca_pro_claim_candidates(text),
 public.ca_pro_appointment(uuid,timestamptz,text) to authenticated;

-- For privileged moderation after verifying the claim. Older claimed listings
-- become visible once their manager confirms the required location details.
create function public.ca_pro_review_application(claim uuid, approve boolean)
returns void language plpgsql security definer set search_path='' as $$
declare c public.business_claims%rowtype;
begin
 select * into c from public.business_claims where id=claim and status='pending' for update;
 if not found or approve is null then raise exception 'Pending claim unavailable'; end if;
 perform 1 from public.directory_listings where id=c.listing_id for update;
 if approve then
   if exists (select 1 from public.commercial_representatives where listing_id=c.listing_id and role='manager')
     and not exists (select 1 from public.commercial_representatives where listing_id=c.listing_id and role='manager' and user_id=c.claimant_id)
   then raise exception 'This business already has a manager'; end if;
   insert into public.commercial_representatives(listing_id,user_id,role)
   values(c.listing_id,c.claimant_id,'manager') on conflict do nothing;
   update public.commercial_representatives set role='manager' where listing_id=c.listing_id and user_id=c.claimant_id;
   update public.directory_listings set published=true where id=c.listing_id and not is_demo;
 end if;
 update public.business_claims set status=case when approve then 'approved' else 'rejected' end where id=claim;
end $$;
revoke all on function public.ca_pro_review_application(uuid,boolean) from public,anon,authenticated;
grant execute on function public.ca_pro_review_application(uuid,boolean) to service_role;

-- Admin or billing webhooks can activate appointment requests per approved business.
-- update public.directory_listings set appointment_booking_enabled=true where slug='approved-business';
commit;
