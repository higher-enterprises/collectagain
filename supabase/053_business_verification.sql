begin;
alter table public.business_claims add column if not exists proof_path text, add column if not exists review_note text, add column if not exists reviewed_by uuid references auth.users, add column if not exists reviewed_at timestamptz;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('business-proof','business-proof',false,10485760,array['application/pdf','image/jpeg','image/png']) on conflict(id) do nothing;
create policy ca_proof_upload on storage.objects for insert to authenticated with check(bucket_id='business-proof' and (storage.foldername(name))[1]=auth.uid()::text);
create policy ca_proof_read on storage.objects for select to authenticated using(bucket_id='business-proof' and ((storage.foldername(name))[1]=auth.uid()::text or public.ca_membership_level()='admin'));
create policy ca_claim_admin_read on public.business_claims for select to authenticated using(public.ca_membership_level()='admin');
create function public.ca_submit_verified_claim(l uuid,p jsonb,e text,proof text) returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; new_slug text; begin
if auth.uid() is null or split_part(proof,'/',1)<>auth.uid()::text or not exists(select 1 from storage.objects where bucket_id='business-proof' and name=proof) then raise exception 'Upload proof first'; end if;
if l is null then new_slug:=public.ca_pro_apply(p,e); select id into l from public.directory_listings where directory_listings.slug=new_slug; else perform public.ca_business_claim(l,e); end if;
update public.business_claims set proof_path=proof where listing_id=l and claimant_id=auth.uid() and status='pending' returning id into c;
insert into public.collector_notifications(recipient_id,actor_id,kind,subject_id) select m.user_id,auth.uid(),'business_claim_pending',c from public.ca_memberships m join public.profiles f on f.id=m.user_id where m.level='admin' on conflict do nothing;
return c; end $$;
create function public.ca_admin_review_claim(c uuid,approve boolean,note text) returns void language plpgsql security definer set search_path='' as $$
declare applicant uuid; begin
if public.ca_membership_level()<>'admin' then raise exception 'Administrator required'; end if;
select claimant_id into applicant from public.business_claims where id=c and status='pending' and proof_path is not null for update;
if not found or length(trim(coalesce(note,''))) not between 1 and 2000 then raise exception 'Proof and review note required'; end if;
perform public.ca_pro_review_application(c,approve);
update public.business_claims set review_note=note,reviewed_by=auth.uid(),reviewed_at=now() where id=c;
insert into public.collector_notifications(recipient_id,actor_id,kind,subject_id) values(applicant,auth.uid(),case when approve then 'business_claim_approved' else 'business_claim_rejected' end,c) on conflict do nothing;
end $$;
create function public.ca_admin_claim_queue() returns table(id uuid,business text,claimant_id uuid,email text,evidence text,proof_path text,status text,review_note text,created_at timestamptz) language plpgsql security definer set search_path='' as $$ begin
if public.ca_membership_level()<>'admin' then raise exception 'Administrator required'; end if;
return query select c.id,d.name,c.claimant_id,u.email::text,c.evidence,c.proof_path,c.status,c.review_note,c.created_at from public.business_claims c join public.directory_listings d on d.id=c.listing_id join auth.users u on u.id=c.claimant_id order by c.created_at desc; end $$;
revoke all on function public.ca_submit_verified_claim(uuid,jsonb,text,text),public.ca_admin_review_claim(uuid,boolean,text),public.ca_admin_claim_queue() from public,anon;
grant execute on function public.ca_submit_verified_claim(uuid,jsonb,text,text),public.ca_admin_review_claim(uuid,boolean,text),public.ca_admin_claim_queue() to authenticated;
-- Legacy entry points must not bypass the document requirement. Definer wrapper retains access.
revoke execute on function public.ca_business_claim(uuid,text),public.ca_pro_apply(jsonb,text) from authenticated;
commit;
