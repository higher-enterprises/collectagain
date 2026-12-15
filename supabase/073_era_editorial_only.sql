BEGIN;
ALTER TABLE public.ca_era_editorial ADD COLUMN IF NOT EXISTS brands jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE OR REPLACE FUNCTION public.ca_era_editorial_guide(p_decade integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
SELECT jsonb_build_object(
 'description', e.description, 'image_url', e.image_url,
 'highlights', coalesce(to_jsonb(e.highlights),'[]'::jsonb),
 'brands', coalesce(e.brands,'[]'::jsonb),
 'years', (SELECT coalesce(jsonb_agg(jsonb_build_object('year', y, 'description', a.description, 'image_url', a.image_url) ORDER BY y),'[]'::jsonb)
 FROM generate_series(p_decade,least(p_decade+9,extract(year from current_date)::integer)) y
 LEFT JOIN public.ca_year_editorial a ON a.year=y)
) FROM (SELECT p_decade AS decade) d LEFT JOIN public.ca_era_editorial e ON e.decade=d.decade;
$$;
REVOKE ALL ON FUNCTION public.ca_era_editorial_guide(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ca_era_editorial_guide(integer) TO anon,authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
