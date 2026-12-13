BEGIN;
CREATE OR REPLACE FUNCTION public.ca_import_open_catalog(p jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $$
DECLARE cid uuid:=(p->>'id')::uuid; rid uuid; y integer:=(p->>'issue_year')::integer; existing uuid; cat text:=p->>'category';
BEGIN
IF p->>'approved' IS DISTINCT FROM 'true' OR p->>'local_image' NOT LIKE '/images/catalog-acquired/%' OR p->>'source_url' NOT LIKE 'https://%' THEN RAISE EXCEPTION 'Unapproved or invalid record'; END IF;
IF NOT EXISTS(SELECT 1 FROM ca.categories WHERE slug=cat) THEN RAISE EXCEPTION 'Unknown category %',cat; END IF;
SELECT c.id INTO existing FROM ca.catalog c JOIN ca.resources r ON r.id=c.resource_id WHERE c.category_slug=cat AND lower(r.name)=lower(p->>'name') AND c.issue_year IS NOT DISTINCT FROM y AND c.id<>cid LIMIT 1;
IF existing IS NOT NULL THEN RAISE NOTICE 'Possible duplicate skipped: %',p->>'name'; RETURN existing; END IF;
INSERT INTO ca.resources(id,kind,slug,name,published,metadata) VALUES(md5('resource-'||cid::text)::uuid,'catalog','open-'||cid::text,p->>'name',true,p-'raw'-'approved') ON CONFLICT DO NOTHING;
SELECT id INTO STRICT rid FROM ca.resources WHERE kind='catalog' AND slug='open-'||cid::text;
INSERT INTO ca.catalog(id,resource_id,category_slug,issue_year,year_precision) VALUES(cid,rid,cat,y,CASE WHEN y IS NULL THEN 'unknown' ELSE 'exact' END) ON CONFLICT(id) DO NOTHING;
INSERT INTO public.catalog_reference_details(catalog_id,manufacturer,brand,series,item_number,edition,image_url,image_source_url) VALUES(cid,p->>'manufacturer',p->>'brand',p->>'series',p->>'item_number',p->>'edition',p->>'local_image',p->>'source_url') ON CONFLICT(catalog_id) DO NOTHING;
RETURN cid;
END $$;
REVOKE ALL ON FUNCTION public.ca_import_open_catalog(jsonb) FROM PUBLIC,anon,authenticated;
CREATE INDEX IF NOT EXISTS ca_catalog_acquisition_year ON ca.catalog(issue_year,category_slug);
COMMIT;
