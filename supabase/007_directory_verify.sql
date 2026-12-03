select category,count(*) from public.directory_listings where published group by category order by category;
select tablename,rowsecurity from pg_tables where schemaname='public' and tablename like 'directory_%';
