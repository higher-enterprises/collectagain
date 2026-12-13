-- APPLICATION database only. Read-only RPC; no existing tables modified.
CREATE OR REPLACE FUNCTION public.ca_catalog_detail(p_id uuid)
RETURNS TABLE(id uuid,name text,category text,issue_year integer,manufacturer text,brand text,series text,item_number text,edition text,image_url text,image_source_url text,source_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
SELECT c.id,r.name,k.name,c.issue_year,d.manufacturer,d.brand,d.series,d.item_number,d.edition,d.image_url,d.image_source_url,r.metadata->>'source_url'
FROM ca.catalog c JOIN ca.resources r ON r.id=c.resource_id JOIN ca.categories k ON k.slug=c.category_slug LEFT JOIN public.catalog_reference_details d ON d.catalog_id=c.id WHERE c.id=p_id AND r.published;
$$;
REVOKE ALL ON FUNCTION public.ca_catalog_detail(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ca_catalog_detail(uuid) TO anon,authenticated;
