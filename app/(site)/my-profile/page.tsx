"use client";
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';

export default function Page() {
    const router = useRouter();
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        async function load() {
            try {
                const db = getSupabase();
                const { data: { user } } = await db.auth.getUser();
                if (!user) { router.replace('/login'); return; }
                const { data, error } = await db.from('profiles').select('username').eq('id', user.id).single();
                if (error) throw error;
                if (active) router.replace(data.username ? '/collectors/' + encodeURIComponent(data.username) : '/my-account');
            } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Unable to load profile.'); }
        }
        void load();
        return () => { active = false; };
    }, [router]);
    return <p role="status">{error || 'Opening your profile…'} {error && <Link href="/my-account">My Account</Link>}</p>;
}
