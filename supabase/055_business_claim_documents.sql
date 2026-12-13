begin;
alter table public.business_claims add column if not exists documents jsonb not null default '[]', add column if not exists representative jsonb;
create or replace function public.ca_submit_claim_documents(l uuid,p jsonb,e text,representative jsonb,documents jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; d jsonb; begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if jsonb_typeof(documents) is distinct from 'array' or jsonb_array_length(documents) not between 1 and 5 then raise exception 'One to five documents required'; end if;
 if jsonb_typeof(representative) is distinct from 'object' or length(trim(coalesce(representative->>'name',''))) not between 1 and 150 or coalesce(representative->>'role','') not in ('Owner','Co-owner','Manager','Authorized representative') or length(trim(coalesce(representative->>'email',''))) not between 3 and 254 or length(trim(coalesce(representative->>'phone',''))) not between 1 and 40 then raise exception 'Representative information required'; end if;
 for d in select value from jsonb_array_elements(documents) loop
 if coalesce(split_part(d->>'path','/',1),'')<>auth.uid()::text or not exists(select 1 from storage.objects where bucket_id='business-proof' and name=d->>'path') or length(coalesce(d->>'name','')) not between 1 and 255 then raise exception 'Invalid supporting document'; end if;
 end loop;
 c:=public.ca_submit_verified_claim(l,p,e,documents->0->>'path');
 update public.business_claims b set documents=ca_submit_claim_documents.documents, representative=ca_submit_claim_documents.representative where b.id=c and b.claimant_id=auth.uid();
 return c;
end $$;
create or replace function public.ca_admin_claim_documents_queue() returns table(id uuid,business text,claimant_id uuid,email text,evidence text,proof_path text,status text,review_note text,created_at timestamptz,documents jsonb,representative jsonb) language plpgsql security definer set search_path='' as $$ begin
 if public.ca_membership_level() is distinct from 'admin' then raise exception 'Administrator required'; end if;
 return query select q.id,q.business,q.claimant_id,q.email,q.evidence,q.proof_path,q.status,q.review_note,q.created_at,b.documents,b.representative from public.ca_admin_claim_queue() q join public.business_claims b on b.id=q.id;
end $$;
revoke all on function public.ca_submit_claim_documents(uuid,jsonb,text,jsonb,jsonb),public.ca_admin_claim_documents_queue() from public,anon;
grant execute on function public.ca_submit_claim_documents(uuid,jsonb,text,jsonb,jsonb),public.ca_admin_claim_documents_queue() to authenticated;
commit;
