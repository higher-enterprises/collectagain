begin;
-- Stream channels are server-only: no collector is ever added as a Stream member.
-- Membership is checked by the API for every read and send.
revoke insert,update,delete on public.collector_club_members,public.collector_clubs from anon,authenticated;
commit;
