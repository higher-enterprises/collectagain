-- Set account_email to the Collect Again login that owns the physical card.
-- Apply migrations 039 and 040 and run the Fleer checklist seed first.
begin;
select pg_advisory_xact_lock(821001);
do $setup$
declare
 account_email constant text:='YOUR_COLLECT_AGAIN_LOGIN_EMAIL';
 collector uuid;
 build uuid;
 target_collection uuid;
 card uuid;
 owned_copy uuid;
 copy_name constant text:='2002-03 Fleer Platinum Finish Mike Miller #68 — 35/100';
begin
 if account_email='YOUR_COLLECT_AGAIN_LOGIN_EMAIL' then raise exception 'Enter the intended Collect Again sign-in email'; end if;
 select p.id into strict collector from public.profiles p join auth.users u on u.id=p.id where lower(u.email)=lower(account_email);
 select k.id,m.catalog_id into strict build,card
 from public.catalog_checklists k join public.catalog_checklist_slots s on s.checklist_id=k.id and s.position=68
 join public.catalog_checklist_matches m on m.slot_id=s.id
 where k.published and k.title='2002–03 Fleer Platinum Basketball — Platinum Finish /100';

 select i.id into owned_copy
 from public.collection_items i join public.collections c on c.id=i.collection_id
 where c.owner_id=collector and ((i.catalog_id=card and i.instance_attributes->>'serial_number'='35/100') or i.name=copy_name);
 if owned_copy is null then
   select c.id into target_collection from public.collections c join public.collection_builds b on b.collection_id=c.id
   where c.owner_id=collector and b.checklist_id=build order by c.id limit 1;
   if target_collection is null then
     insert into public.collections(owner_id,name,is_public)
     values(collector,'2002–03 Fleer Platinum Basketball — Platinum Finish /100',false) returning id into target_collection;
     insert into public.collection_builds(collection_id,checklist_id) values(target_collection,build);
   end if;
   insert into public.collection_items(collection_id,name,category,year,catalog_id,manufacturer,availability,instance_attributes)
   values(target_collection,copy_name,'Sports Cards',2003,card,'Fleer/SkyBox International','collection',
     jsonb_build_object('serial_number','35/100','card_number','68','season','2002-03','team','Memphis Grizzlies'));
 end if;
end
$setup$;
commit;
