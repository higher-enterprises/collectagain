DO $seed$
DECLARE rid uuid; cid uuid;
BEGIN
  SELECT id INTO rid FROM ca.resources WHERE kind='catalog' AND (slug='news-1948-gandhi-service' OR lower(name)=lower('1948 Mahatma Gandhi Service Stamp')) LIMIT 1;
  IF rid IS NULL THEN
    rid := '5c3da93d-ec92-5c9e-b8bf-b0d4227e24d6';
    INSERT INTO ca.resources(id,kind,slug,name,published,metadata) VALUES(rid,'catalog','news-1948-gandhi-service','1948 Mahatma Gandhi Service Stamp',true,jsonb_build_object('source_url','https://www.stampsandcanada.com/stamps-articles-international/indian-postage-mahatma-gandhi-service-issue-1948-stamp/41','home_featured',true,'manufacturer','India Post'));
  ELSE
    UPDATE ca.resources SET metadata=coalesce(metadata,'{}'::jsonb)||'{"home_featured":true}'::jsonb WHERE id=rid AND published=true;
  END IF;
  SELECT id INTO cid FROM ca.catalog WHERE resource_id=rid LIMIT 1;
  IF cid IS NULL THEN
    cid := '123484e3-584f-58b1-9a8b-808771cb75fa';
    INSERT INTO ca.catalog(id,resource_id,category_slug,issue_year,year_precision) VALUES(cid,rid,'stamps',1948,'exact');
  END IF;
  INSERT INTO public.catalog_reference_details(catalog_id,manufacturer) VALUES(cid,'India Post') ON CONFLICT(catalog_id) DO NOTHING;
  SELECT id INTO rid FROM ca.resources WHERE kind='catalog' AND (slug='news-sega-dreamcast' OR lower(name)=lower('Sega Dreamcast')) LIMIT 1;
  IF rid IS NULL THEN
    rid := '368ec934-96c9-5062-a1b0-1be51f603d40';
    INSERT INTO ca.resources(id,kind,slug,name,published,metadata) VALUES(rid,'catalog','news-sega-dreamcast','Sega Dreamcast',true,jsonb_build_object('source_url','https://retrododo.com/the-dreamcast-has-come-to-the-analogue-pocket-in-a-new-proof-of-concept-core/','home_featured',true,'manufacturer','Sega'));
  ELSE
    UPDATE ca.resources SET metadata=coalesce(metadata,'{}'::jsonb)||'{"home_featured":true}'::jsonb WHERE id=rid AND published=true;
  END IF;
  SELECT id INTO cid FROM ca.catalog WHERE resource_id=rid LIMIT 1;
  IF cid IS NULL THEN
    cid := 'df551a68-49a5-531e-8017-f5bd05223f2f';
    INSERT INTO ca.catalog(id,resource_id,category_slug,issue_year,year_precision) VALUES(cid,rid,'video-games',NULL,'unknown');
  END IF;
  INSERT INTO public.catalog_reference_details(catalog_id,manufacturer) VALUES(cid,'Sega') ON CONFLICT(catalog_id) DO NOTHING;
  SELECT id INTO rid FROM ca.resources WHERE kind='catalog' AND (slug='news-india-50-rupee-2017' OR lower(name)=lower('2017 India 50 Rupee Banknote')) LIMIT 1;
  IF rid IS NULL THEN
    rid := 'c3482da8-ad7f-5c8f-8449-81b53ed098a6';
    INSERT INTO ca.resources(id,kind,slug,name,published,metadata) VALUES(rid,'catalog','news-india-50-rupee-2017','2017 India 50 Rupee Banknote',true,jsonb_build_object('source_url','https://coinweek.com/india-introduces-50-200-rupee-banknotes-new-mahatma-gandhi-series/','home_featured',true,'manufacturer','Reserve Bank of India'));
  ELSE
    UPDATE ca.resources SET metadata=coalesce(metadata,'{}'::jsonb)||'{"home_featured":true}'::jsonb WHERE id=rid AND published=true;
  END IF;
  SELECT id INTO cid FROM ca.catalog WHERE resource_id=rid LIMIT 1;
  IF cid IS NULL THEN
    cid := 'ccc61b0a-1291-5dd0-8b11-91fd01804a80';
    INSERT INTO ca.catalog(id,resource_id,category_slug,issue_year,year_precision) VALUES(cid,rid,'coins-currency',2017,'exact');
  END IF;
  INSERT INTO public.catalog_reference_details(catalog_id,manufacturer) VALUES(cid,'Reserve Bank of India') ON CONFLICT(catalog_id) DO NOTHING;
END $seed$;
SELECT * FROM public.ca_home_catalog();
