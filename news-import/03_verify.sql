SELECT category_slug,status,count(*) FROM public.news_stories GROUP BY 1,2 ORDER BY 1,2;
SELECT retrieval_method,count(*) FROM public.news_feeds GROUP BY 1;
