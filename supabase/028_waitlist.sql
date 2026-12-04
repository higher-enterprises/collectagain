begin;
create table if not exists public.ca_waitlist (
 email text primary key,
 created_at timestamptz not null default now(),
 constraint ca_waitlist_email_valid check (length(email) <= 254 and email = lower(btrim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')
);
alter table public.ca_waitlist enable row level security;
revoke all on public.ca_waitlist from public, anon, authenticated;
create or replace function public.ca_join_waitlist(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(p_email));
begin
 if v_email is null or length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
  raise exception 'Invalid email address';
 end if;
 insert into public.ca_waitlist(email) values(v_email) on conflict(email) do nothing;
end;
$$;
revoke all on function public.ca_join_waitlist(text) from public;
grant execute on function public.ca_join_waitlist(text) to anon, authenticated;
commit;
