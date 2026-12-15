begin;
create or replace function public.ca_apply_beta(p_application jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(p_application->>'email'));
begin
 if jsonb_typeof(p_application) is distinct from 'object' or length(p_application::text)>8000 or e is null or length(e)>254 or e !~ '^[^ @]+@[^ @]+[.][^ @]+$' then raise exception 'Invalid application'; end if;
 if exists(select 1 from unnest(array['first_name','last_name','city','region','postal_code','interests','experience']) k where coalesce(trim(p_application->>k),'')='') then raise exception 'Missing application fields'; end if;
 insert into public.ca_beta_applications(email,application) values(e,p_application) on conflict(email) do nothing;
end; $$;
revoke all on function public.ca_apply_beta(jsonb) from public;
grant execute on function public.ca_apply_beta(jsonb) to anon,authenticated;
commit;
notify pgrst, 'reload schema';
