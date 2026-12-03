begin;
create table public.collector_notifications (
 id uuid primary key default gen_random_uuid(), recipient_id uuid not null references public.profiles(id) on delete cascade,
 actor_id uuid references public.profiles(id) on delete set null, kind text not null, subject_id uuid not null,
 club_id uuid references public.collector_clubs(id) on delete cascade, created_at timestamptz not null default now(), read_at timestamptz,
 unique(recipient_id,actor_id,kind,subject_id)
);
create index collector_notifications_inbox on public.collector_notifications(recipient_id,created_at desc);
alter table public.collector_notifications enable row level security;
revoke all on public.collector_notifications from anon,authenticated;
grant select,update(read_at) on public.collector_notifications to authenticated;
create policy notification_read on public.collector_notifications for select to authenticated using(recipient_id=auth.uid() and (club_id is null or public.ca_club_role(club_id) is not null));
create policy notification_update on public.collector_notifications for update to authenticated using(recipient_id=auth.uid() and (club_id is null or public.ca_club_role(club_id) is not null)) with check(recipient_id=auth.uid() and (club_id is null or public.ca_club_role(club_id) is not null));
create function public.ca_notification_emit(r uuid,a uuid,k text,s uuid,c uuid default null) returns void language sql security definer set search_path='' as $$
 insert into public.collector_notifications(recipient_id,actor_id,kind,subject_id,club_id) select r,a,k,s,c where r is not null and r is distinct from a on conflict do nothing;
$$;
revoke all on function public.ca_notification_emit(uuid,uuid,text,uuid,uuid) from public,anon,authenticated;
create function public.ca_notification_event() returns trigger language plpgsql security definer set search_path='' as $$
declare r uuid; a uuid; c uuid; parent_owner uuid;
begin
case tg_table_name
when 'collector_follows' then perform public.ca_notification_emit(new.followed_id,new.follower_id,'follow',new.followed_id);
when 'community_post_likes' then select owner_id into r from public.community_post_details where id=new.post_id and published and not deleted; perform public.ca_notification_emit(r,new.owner_id,'like',new.post_id);
when 'community_post_comments' then select owner_id into r from public.community_post_details where id=new.post_id and published and not deleted; perform public.ca_notification_emit(r,new.owner_id,'comment',new.id); if new.parent_id is not null then select owner_id into parent_owner from public.community_post_comments where id=new.parent_id and post_id=new.post_id; if parent_owner is distinct from r then perform public.ca_notification_emit(parent_owner,new.owner_id,'reply',new.id); end if; end if;
when 'collector_club_members' then
 if tg_op='INSERT' then select owner_id into r from public.collector_clubs where id=new.club_id; perform public.ca_notification_emit(r,new.user_id,case when new.status='pending' then 'club_request' else 'club_join' end,new.club_id,new.club_id);
 elsif old.status='pending' and new.status='active' then select owner_id into a from public.collector_clubs where id=new.club_id; perform public.ca_notification_emit(new.user_id,a,'club_approved',new.club_id,new.club_id); end if;
when 'collector_club_likes' then select author_id,club_id into r,c from public.collector_club_posts where id=new.post_id; perform public.ca_notification_emit(r,new.user_id,'club_like',new.post_id,c);
when 'collector_club_comments' then select author_id,club_id into r,c from public.collector_club_posts where id=new.post_id; perform public.ca_notification_emit(r,new.author_id,'club_comment',new.id,c); if new.parent_id is not null then select author_id into parent_owner from public.collector_club_comments where id=new.parent_id and post_id=new.post_id; if parent_owner is distinct from r then perform public.ca_notification_emit(parent_owner,new.author_id,'club_reply',new.id,c); end if; end if;
end case; return new; end $$;
revoke all on function public.ca_notification_event() from public,anon,authenticated;
create trigger ca_notify_event after insert on public.collector_follows for each row execute function public.ca_notification_event();
create trigger ca_notify_event after insert on public.community_post_likes for each row execute function public.ca_notification_event();
create trigger ca_notify_event after insert on public.community_post_comments for each row execute function public.ca_notification_event();
create trigger ca_notify_event after insert or update of status on public.collector_club_members for each row execute function public.ca_notification_event();
create trigger ca_notify_event after insert on public.collector_club_likes for each row execute function public.ca_notification_event();
create trigger ca_notify_event after insert on public.collector_club_comments for each row execute function public.ca_notification_event();
commit;
