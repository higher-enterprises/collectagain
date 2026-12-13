begin;
alter table public.news_stories add column if not exists featured_sort integer;
create index if not exists newsroom_latest_idx on public.news_stories (published_at desc nulls last,id) where status='published';
commit;
