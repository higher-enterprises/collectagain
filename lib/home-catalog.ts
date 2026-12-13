import { getSupabase } from '@/lib/supabase';
export type Item = {
    id: string;
    name: string;
    category: string;
    issue_year: number | null;
    image_url: string | null;
};
export async function fetchHomeCatalog(): Promise<Item[]> {
    const { data, error } = await getSupabase().rpc('ca_home_catalog');
    if (error)
        throw error;
    return data ?? [];
}
export function filterHomeCatalog(items: Item[], { category, query, year, decade }: {
    category: string;
    query: string;
    year: number | null;
    decade: number | null;
}) {
    return items.filter((i) => (category === 'All' || i.category === category) &&
        i.name.toLowerCase().includes(query.toLowerCase()) &&
        (year !== null
            ? i.issue_year === year
            : decade === null ||
                (i.issue_year !== null &&
                    Math.floor(i.issue_year / 10) * 10 === decade)));
}
