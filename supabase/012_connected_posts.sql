begin;
alter table public.community_post_details add column if not exists shared_items uuid[] not null default '{}';
alter table public.community_post_comments add column if not exists parent_id uuid references public.community_post_comments(id) on delete cascade;
create index if not exists community_posts_page_idx on public.community_post_details(created_at desc,id desc) where published and not deleted;
commit;
