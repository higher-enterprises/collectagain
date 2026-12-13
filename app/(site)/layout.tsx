"use client";
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/header';
import SiteFooter from '@/components/site-footer';
import { getSupabase } from '@/lib/supabase';
import { permits, routeAccess, type Membership } from '@/lib/access-policy';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
    const path = usePathname();
    const router = useRouter();
    const [membership, setMembership] = useState<Membership | null>(null);
    useEffect(() => {
        let active = true;
        let revision = 0;
        const db = getSupabase();
        async function verify() {
            const current = ++revision;
            let result: Membership = 'visitor';
            try {
                const { data: { user } } = await db.auth.getUser();
                if (user) {
                    result = 'registered';
                    const { data } = await db.rpc('ca_membership_level');
                    if (data === 'member' || data === 'admin') result = data;
                }
            } catch { /* fail closed */ }
            if (active && current === revision) setMembership(result);
        }
        const { data: { subscription } } = db.auth.onAuthStateChange((_event, session) => {
            if (!session) { ++revision; setMembership('visitor'); }
            else setTimeout(() => { if (active) void verify(); }, 0);
        });
        void verify();
        return () => { active = false; subscription.unsubscribe(); };
    }, []);
    const level = routeAccess(path);
    useEffect(() => {
        if (membership === 'visitor' && level !== 'public') router.replace((window.location.hostname === 'business.collectagain.com' ? '/business/login' : '/login') + '?next=' + encodeURIComponent(path));
    }, [membership, level, path, router]);
    if (level !== 'public' && membership === null) return <><Header membership="visitor"/><main className="site-frame" aria-busy="true" style={{minHeight:480}}/></>;
    if (!permits(level, membership ?? 'visitor')) {
        if (membership === 'visitor') return null;
        return <><Header membership={membership ?? 'visitor'}/><main className="site-frame"><section className="landing"><h1>Membership access</h1><p>Your account is registered. Community access is available after approval.</p><Link href="/my-account">My account</Link> · <Link href="/marketplace">Explore the marketplace</Link></section><SiteFooter/></main></>;
    }
    return <><Header membership={membership ?? 'visitor'}/><div className="site-frame">{children}<SiteFooter/></div></>;
}
