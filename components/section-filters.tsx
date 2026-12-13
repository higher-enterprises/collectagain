'use client';
import { createContext, useContext, useState } from 'react';
export const Filters = createContext({ query: '', category: 'All', subcategory: '', decade: null as number | null, year: null as number | null, reset: () => { } });
export const useFilters = () => useContext(Filters);
export function useSectionFilterState() {
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('All');
    const [subcategory, setSubcategory] = useState('');
    const [decade, setDecade] = useState<number | null>(null);
    const [year, setYear] = useState<number | null>(null);
    const reset = () => { setQuery(''); setCategory('All'); setSubcategory(''); setDecade(null); setYear(null); };
    return { query, setQuery, category, setCategory, subcategory, setSubcategory, decade, setDecade, year, setYear, reset };
}
