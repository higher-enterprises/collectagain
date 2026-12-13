-- ADMINISTRATIVE database only. Includes existing manually seeded associations and exact source matches.
CREATE OR REPLACE FUNCTION public.ca_catalog_related_news(p_id uuid,p_source text)
RETURNS TABLE(id uuid,title text,description text,image_url text,published_at timestamptz,publisher text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
SELECT n.id,n.title,CASE WHEN f.allow_excerpt THEN coalesce(n.short_description,n.long_description) END,CASE WHEN f.allow_thumbnail THEN n.thumbnail_url END,n.published_at::timestamptz,f.name FROM public.news_stories n JOIN public.news_feeds f ON f.id=n.feed_id WHERE n.status='published' AND n.published_at<=now() AND (n.source_url=p_source OR EXISTS(SELECT 1 FROM public.news_story_collectibles l WHERE l.story_id=n.id AND l.catalog_id=p_id)) ORDER BY n.published_at DESC LIMIT 12;
$$;
REVOKE ALL ON FUNCTION public.ca_catalog_related_news(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ca_catalog_related_news(uuid,text) TO service_role;
