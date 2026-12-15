"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabase } from '@/lib/supabase';

export default function EntryPage() {
    const router = useRouter();
    useEffect(() => {
        let active = true;
        async function enter() {
            let destination = '/welcome';
            try {
                const { data: { user } } = await getSupabase().auth.getUser();
                if (user) destination = '/home';
            } catch { /* Guests use the welcome page. */ }
            if (active) router.replace(destination);
        }
        void enter();
        return () => { active = false; };
    }, [router]);
    return null;
}
