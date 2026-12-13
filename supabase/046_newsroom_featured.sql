-- Administrative database only. Select 12 existing published articles.
-- No inserts, schema changes, temporary tables or changes to article status.
DO $feature$
DECLARE
  urls text[] := ARRAY['https://allvintagecards.com/1986-fleer-michael-jordan-sticker-buying-guide/','https://mtgrocks.com/new-mtg-artist-secret-lair-drop-may-be-coming-soon/','https://comicbookinvest.com/2020/01/18/star-wars-comics-1st-appearances-master-list/','https://www.jeditemplearchives.com/2026-12-09-pre-order-the-hot-toys-clone-commander-doom-sixth-scale-figure/','https://new.coinsweekly.com/people-and-markets/largest-hoard-of-ancient-gold-coins-discovered-in-luxembourg/','https://www.stampsandcanada.com/stamps-articles-international/indian-postage-mahatma-gandhi-service-issue-1948-stamp/41','https://scpauctions.com/kirk-gibson-memorabilia/','https://www.antiquetrader.com/lost-pearl-harbor-telegram-recovered-by-national-archives','https://retrododo.com/the-dreamcast-has-come-to-the-analogue-pocket-in-a-new-proof-of-concept-core/','https://superdeluxeedition.com/news/paul-mccartney-announces-wings-half-speed-vinyl-reissues/','https://news.artnet.com/market/jmw-turner-auction-record-2847316','https://rarebooksdigest.com/2026/01/17/rare-book-sale-monitor-2025-review/'];
  matched integer;
  base_rank integer;
  i integer;
BEGIN
  SELECT count(*) INTO matched FROM public.news_stories
  WHERE source_url = ANY(urls) AND status='published' AND published_at <= now();
  IF matched <> 12 THEN RAISE EXCEPTION 'Expected 12 eligible articles, found %; no changes made', matched; END IF;
  SELECT least(coalesce(min(featured_sort),0),0) INTO base_rank FROM public.news_stories WHERE featured=true AND NOT (source_url = ANY(urls));
  FOR i IN 1..12 LOOP
    UPDATE public.news_stories SET featured=true, featured_sort=base_rank-13+i
    WHERE source_url=urls[i] AND status='published' AND published_at <= now();
  END LOOP;
END $feature$;
SELECT title, category_slug, featured_sort FROM public.news_stories WHERE featured=true AND status='published' AND published_at <= now() ORDER BY featured_sort ASC NULLS LAST, published_at DESC, id LIMIT 12;
