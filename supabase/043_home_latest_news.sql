-- Run in the administrative/news Supabase project, not the marketplace database.
BEGIN;
CREATE INDEX IF NOT EXISTS news_stories_home_latest_idx ON public.news_stories (category_slug, published_at DESC, id) WHERE status = 'published' AND published_at IS NOT NULL;
CREATE OR REPLACE FUNCTION public.home_latest_news()
RETURNS TABLE(id uuid, title text, category_slug text, published_at timestamptz, publisher text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
 SELECT DISTINCT ON (s.category_slug) s.id, s.title::text, s.category_slug::text, s.published_at::timestamptz, COALESCE(f.name::text,'External publisher')
 FROM public.news_stories s LEFT JOIN public.news_feeds f ON f.id=s.feed_id
 WHERE s.status='published' AND s.published_at IS NOT NULL AND s.published_at <= now()
 AND s.category_slug IN ('toys-figures','sports-cards','trading-cards','comics','coins-currency','stamps','sports-memorabilia','antiques-vintage','video-games','vinyl-music','movies-tv','books-magazines','art','sneakers','other-collectibles')
 AND s.source_url ~* '^https?://[^[:space:]]+$'
 ORDER BY s.category_slug, s.published_at DESC, s.id;
$$;
REVOKE ALL ON FUNCTION public.home_latest_news() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.home_latest_news() TO service_role;
GRANT SELECT ON public.news_stories, public.news_feeds TO service_role;
COMMIT;
