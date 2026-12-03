begin;
alter table public.collector_clubs add column rules text not null default '' check(length(rules)<=4000);
create policy club_active_directory on public.collector_club_members for select to authenticated using(status='active' and public.ca_club_role(club_id) is not null);
create function public.ca_club_settings(c uuid,n text,d text,k text,rules_text text) returns void language plpgsql security definer set search_path='' as $$ begin
if coalesce(public.ca_club_role(c),'') not in ('owner','admin') then raise exception 'Not authorized'; end if;
update public.collector_clubs set name=trim(n),description=d,category=k,rules=rules_text where id=c;
end $$;
create function public.ca_club_transfer(c uuid,u uuid) returns void language plpgsql security definer set search_path='' as $$ begin
perform 1 from public.collector_clubs where id=c for update;
if coalesce(public.ca_club_role(c),'') <> 'owner' or u=auth.uid() then raise exception 'Not authorized'; end if;
update public.collector_club_members set role='owner' where club_id=c and user_id=u and status='active';
if not found then raise exception 'Select an active member'; end if;
update public.collector_club_members set role='admin' where club_id=c and user_id=auth.uid();
update public.collector_clubs set owner_id=u where id=c;
end $$;
create function public.ca_club_delete(c uuid) returns void language plpgsql security definer set search_path='' as $$ begin
if coalesce(public.ca_club_role(c),'') <> 'owner' then raise exception 'Not authorized'; end if;
delete from public.collector_clubs where id=c and owner_id=auth.uid();
end $$;
revoke all on function public.ca_club_settings(uuid,text,text,text,text),public.ca_club_transfer(uuid,uuid),public.ca_club_delete(uuid) from public;
grant execute on function public.ca_club_settings(uuid,text,text,text,text),public.ca_club_transfer(uuid,uuid),public.ca_club_delete(uuid) to authenticated;
commit;
