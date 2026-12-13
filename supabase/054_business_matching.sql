begin;
create or replace function public.ca_business_matches(q text,z text,ph text,ct text)
returns table(id uuid,slug text,name text,city text,region text,postal_code text)
language sql stable security definer set search_path='' as $$
 select d.id,d.slug,d.name,d.city,d.region,d.postal_code from public.directory_listings d
 where d.published and not d.is_demo and length(trim(q)) between 2 and 150 and (
 strpos(lower(d.name),lower(trim(q)))>0 or
 regexp_replace(lower(d.name),'[^a-z0-9]','','g')=regexp_replace(lower(q),'[^a-z0-9]','','g') or
 (length(regexp_replace(ph,'[^0-9]','','g'))>=10 and regexp_replace(d.phone,'[^0-9]','','g')=regexp_replace(ph,'[^0-9]','','g')))
 order by (coalesce(d.postal_code=z,false)) desc,(lower(d.city)=lower(ct)) desc,d.name limit 30;
$$;
create or replace function public.ca_my_claim_status() returns table(id uuid,business text,status text,review_note text)
language sql stable security definer set search_path='' as $$
 select c.id,d.name,c.status,c.review_note from public.business_claims c join public.directory_listings d on d.id=c.listing_id where c.claimant_id=auth.uid() order by c.created_at desc;
$$;
alter table public.business_claims add column if not exists original_listing_id uuid references public.directory_listings(id);
create or replace function public.ca_admin_match_claim(c uuid,target uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.business_claims%rowtype; begin
 if public.ca_membership_level()<>'admin' then raise exception 'Administrator required'; end if;
 select * into r from public.business_claims where id=c and status='pending' for update;
 if not found then raise exception 'Pending application required'; end if;
 if not exists(select 1 from public.directory_listings where id=target and published and not is_demo) then raise exception 'Existing public listing required'; end if;
 if r.listing_id=target then return; end if;
 if exists(select 1 from public.business_claims where listing_id=target and claimant_id=r.claimant_id and status='pending') then raise exception 'Applicant already has a pending claim for this listing'; end if;
 update public.business_claims set original_listing_id=coalesce(original_listing_id,listing_id),listing_id=target where id=c;
end $$;
create or replace function public.ca_admin_inquiry_queue() returns table(id uuid,business text,status text,created_at timestamptz,customer_id uuid,latest_message text)
language plpgsql security definer set search_path='' as $$ begin
 if public.ca_membership_level()<>'admin' then raise exception 'Administrator required'; end if;
 return query select i.id,coalesce(d.name,i.product_handle),i.status,i.created_at,i.customer_id,(select m.body from public.commercial_messages m where m.inquiry_id=i.id order by m.created_at desc limit 1) from public.commercial_inquiries i left join public.directory_listings d on d.id=i.listing_id order by i.created_at desc limit 500;
end $$;
-- Recheck exact normalized name and ZIP at submission, under a transaction lock.
create or replace function public.ca_submit_verified_claim(l uuid,p jsonb,e text,proof text) returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; new_slug text; matches uuid[]; begin
 if auth.uid() is null or split_part(proof,'/',1)<>auth.uid()::text or not exists(select 1 from storage.objects where bucket_id='business-proof' and name=proof) then raise exception 'Upload proof first'; end if;
 perform pg_advisory_xact_lock(hashtextextended('ca-business-submit',0));
 if (select count(*) from public.business_claims where claimant_id=auth.uid() and status='pending')>=3 then raise exception 'Please wait for pending applications to be reviewed'; end if;
 if l is null then
   select array_agg(d.id) into matches from public.directory_listings d where d.published and not d.is_demo and regexp_replace(lower(d.name),'[^a-z0-9]','','g')=regexp_replace(lower(p->>'name'),'[^a-z0-9]','','g') and d.postal_code=p->>'zip';
   if cardinality(matches)=1 then l:=matches[1]; end if;
   if cardinality(matches)>1 then raise exception 'Multiple matching listings exist. Select the correct listing before submitting.'; end if;
 end if;
 if l is null then new_slug:=public.ca_pro_apply(p,e); select id into l from public.directory_listings where slug=new_slug;
 else
   if public.ca_business_manager(l) then raise exception 'You already manage this business'; end if;
   perform public.ca_business_claim(l,e);
 end if;
 update public.business_claims set proof_path=proof where listing_id=l and claimant_id=auth.uid() and status='pending' returning id into c;
 insert into public.collector_notifications(recipient_id,actor_id,kind,subject_id) select m.user_id,auth.uid(),'business_claim_pending',c from public.ca_memberships m join public.profiles f on f.id=m.user_id where m.level='admin' on conflict do nothing;
 return c;
end $$;
revoke all on function public.ca_business_matches(text,text,text,text),public.ca_my_claim_status(),public.ca_admin_match_claim(uuid,uuid),public.ca_admin_inquiry_queue() from public,anon,authenticated;
grant execute on function public.ca_business_matches(text,text,text,text) to anon,authenticated;
grant execute on function public.ca_my_claim_status(),public.ca_admin_match_claim(uuid,uuid),public.ca_admin_inquiry_queue() to authenticated;
commit;
