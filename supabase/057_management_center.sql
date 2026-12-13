begin;
create or replace function public.ca_manage_businesses(q text,skip_rows integer)
returns table(id uuid,name text,city text,region text,email text,verification text,representatives bigint)
language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is null or public.ca_membership_level() is distinct from 'admin' then raise exception 'Administrator required'; end if;
 return query select d.id,d.name,d.city,d.region,d.email,coalesce((select c.status from public.business_claims c where c.listing_id=d.id order by (c.status='approved') desc,c.created_at desc limit 1),'unverified'),(select count(*) from public.commercial_representatives r where r.listing_id=d.id) from public.directory_listings d where not d.is_demo and (coalesce(q,'')='' or d.name ilike '%'||q||'%' or d.email ilike '%'||q||'%') order by d.name,d.id limit 50 offset greatest(coalesce(skip_rows,0),0);
end $$;
create or replace function public.ca_manage_review_claim(c uuid,approve boolean,note text,evidence_reviewed boolean) returns void language plpgsql security definer set search_path='' as $$
declare applicant uuid; begin
 if auth.uid() is null or public.ca_membership_level() is distinct from 'admin' then raise exception 'Administrator required'; end if;
 if approve is null or length(trim(coalesce(note,''))) not between 1 and 2000 or (approve and evidence_reviewed is distinct from true) then raise exception 'Review note and evidence confirmation required'; end if;
 select claimant_id into applicant from public.business_claims where id=c and status='pending' for update;
 if not found then raise exception 'Pending claim unavailable'; end if;
 perform public.ca_pro_review_application(c,approve);
 update public.business_claims set review_note=case when approve then 'Administrator attested evidence review: ' else 'Administrator rejection: ' end||trim(note),reviewed_by=auth.uid(),reviewed_at=now() where id=c;
 insert into public.collector_notifications(recipient_id,actor_id,kind,subject_id) values(applicant,auth.uid(),case when approve then 'business_claim_approved' else 'business_claim_rejected' end,c) on conflict do nothing;
end $$;
revoke all on function public.ca_manage_businesses(text,integer),public.ca_manage_review_claim(uuid,boolean,text,boolean) from public,anon;
grant execute on function public.ca_manage_businesses(text,integer),public.ca_manage_review_claim(uuid,boolean,text,boolean) to authenticated;
commit;
