begin;
alter table public.directory_listings add column if not exists header_image_url text, add column if not exists logo_url text;
create or replace function public.ca_business_branding(l uuid,h text,g text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.ca_business_manager(l) then raise exception 'Manager required'; end if;
 if (h is not null and (length(h)>2000 or h !~ '^https://res[.]cloudinary[.]com/')) or (g is not null and (length(g)>2000 or g !~ '^https://res[.]cloudinary[.]com/')) then raise exception 'Invalid media URL'; end if;
 update public.directory_listings set header_image_url=h,logo_url=g where id=l;
end $$;
revoke all on function public.ca_business_branding(uuid,text,text) from public,anon,authenticated;
grant execute on function public.ca_business_branding(uuid,text,text) to authenticated;
commit;
