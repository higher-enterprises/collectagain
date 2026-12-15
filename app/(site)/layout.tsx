"use client";
import {TradematPreview} from '@/components/trademat-header';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import CommunityProfilePreview from '@/components/community-profile-preview';
import MarketplaceHome from '@/components/marketplace-home';
import Header from '@/components/header';
import BetaMemberSheet from '@/components/beta-member-sheet';
import CommunityLayout from './community/layout';
import TradespaceLayout from './tradespace/layout';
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
    const businessVerify = path === '/business/verify';
    const businessDashboard = path === '/pros/my-businesses';
    const level = businessVerify ? 'public' : businessDashboard ? 'registered' : routeAccess(path);
    const memberPreview = /^\/(community|tradespace|marketplace)(?:\/|$)/.test(path);
    useEffect(() => {
        if (!memberPreview && membership === 'visitor' && level !== 'public') router.replace((businessDashboard ? '/business/login' : '/login') + '?next=' + encodeURIComponent(path));
    }, [membership, level, path, router, memberPreview]);
    if (path === "/") return <>{children}</>;
    if (businessVerify) return <>{children}</>;
    if (businessDashboard) {
        if (membership === null) return <main aria-busy="true">Loading Business Center…</main>;
        if (membership === 'visitor') return null;
        return <>{children}</>;
    }
    if (level !== 'public' && membership === null) return <><Header membership="visitor"/><main className="site-frame" aria-busy="true" style={{minHeight:480}}/></>;
    if (memberPreview && !permits(level, membership ?? 'visitor')) {
        if (/^\/marketplace(?:\/|$)/.test(path)) {
            return <><Header membership={membership ?? 'visitor'}/><div className="site-frame">
                <div inert aria-hidden="true"><MarketplaceHome inventory={[]} failed={false}/></div>
                <BetaMemberSheet title="Marketplace" path={path}/>
            </div></>;
        }
        const community = path === '/community' || path.startsWith('/community/');
        const title = community ? 'Community' : 'Tradespace';
        const PreviewLayout = community ? CommunityLayout : TradespaceLayout;
        return <><Header membership={membership ?? 'visitor'}/><div className="site-frame">
            <div inert aria-hidden="true"><PreviewLayout>{community && path === "/community" ? <CommunityProfilePreview/> : !community ? <TradematPreview/> : <section className="landing">
                <span className="eyebrow">{title.toUpperCase()}</span>
                <h2>{community ? 'Social' : 'Browse Trademats'}</h2>
                <p>{community ? 'Connect with collectors, share your finds and discover what others are collecting.' : 'Discover collections, find potential trades and connect with fellow collectors.'}</p>
                {community ? <div className="feature"><strong>Collector conversations</strong><p>Share your latest finds and connect with fellow collectors.</p></div> : null}
            </section>}</PreviewLayout></div>
            <BetaMemberSheet title={title} path={path}/>

        </div></>;
    }
    if (!permits(level, membership ?? 'visitor')) {
        if (membership === 'visitor') return null;
        return <><Header membership={membership ?? 'visitor'}/><main className="site-frame"><section className="landing"><h1>Membership access</h1><p>Your account is registered. Community access is available after approval.</p><Link href="/my-account">My account</Link> · <Link href="/marketplace">Explore the marketplace</Link></section><SiteFooter/></main></>;
    }
    return <><Header membership={membership ?? 'visitor'}/><div className="site-frame">{children}<SiteFooter/></div></>;
}
