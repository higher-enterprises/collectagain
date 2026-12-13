'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserRound, LogOut, Layers, Settings, ArrowLeftRight, ShoppingBag, Tag, Gavel, Store, Wallet, Bookmark, ShieldCheck } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { resolveCollectorMedia } from '@/lib/collector-media';
import { getSupabase } from '@/lib/supabase';
import styles from './header-account.module.css';
type Profile = {
    first_name: string;
    last_name: string;
    username: string | null;
    avatar_url: string | null;
};
export default function HeaderAccount() {
    const path = usePathname();
    const [user, setUser] = useState<User | null>(null), [ready, setReady] = useState(false), [profile, setProfile] = useState<Profile | null>(null), [avatar, setAvatar] = useState(''), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let active = true;
        try {
            const db = getSupabase();
            const { data: { subscription } } = db.auth.onAuthStateChange((_event, session) => { if (active) {
                setUser(session?.user ?? null);
                setReady(true);
            } });
            void db.auth.getSession().then(({ data, error }) => { if (active) {
                setUser(data.session?.user ?? null);
                setReady(true);
                if (error)
                    setError(error.message);
            } }).catch(e => { if (active) {
                setError(String(e));
                setReady(true);
            } });
            return () => { active = false; subscription.unsubscribe(); };
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Authentication unavailable');
            setReady(true);
        }
    }, []);
    const id = user?.id;
    const [isAdmin, setIsAdmin] = useState(false);
    useEffect(() => {
        let active = true;
        setIsAdmin(false);
        if (id) void getSupabase().rpc('ca_membership_level').then(({ data }) => {
            if (active) setIsAdmin(data === 'admin');
        });
        return () => { active = false; };
    }, [id, open]);
    useEffect(() => {
        let active = true;
        let resolved = '';
        setProfile(null);
        setAvatar('');
        if (!id)
            return;
        async function load() { try {
            const db = getSupabase();
            const { data } = await db.from('profiles').select('first_name,last_name,username,avatar_url').eq('id', id).single();
            if (!active || !data)
                return;
            setProfile(data);
            if (data.avatar_url) {
                resolved = await resolveCollectorMedia(data.avatar_url);
                if (active) setAvatar(resolved);
                else if (resolved.startsWith('blob:')) URL.revokeObjectURL(resolved);
            }
        }
        catch { /* initials remain available */ } }
        void load();
        return () => { active = false; if (resolved.startsWith('blob:')) URL.revokeObjectURL(resolved); };
    }, [id, path, open]);
    useEffect(() => { setOpen(false); }, [path]);
    useEffect(() => { if (!open)
        return; function outside(e: PointerEvent) { if (!root.current?.contains(e.target as Node))
        setOpen(false); } function escape(e: KeyboardEvent) { if (e.key === 'Escape') {
        setOpen(false);
        root.current?.querySelector('button')?.focus();
    } } document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape); return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); }; }, [open]);
    async function logout() { setBusy(true); setError(''); try {
        const { error } = await getSupabase().auth.signOut({ scope: 'local' });
        if (error)
            throw error;
        setUser(null);
        setOpen(false);
        window.location.assign('/');
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to sign out. Please try again.');
        setBusy(false);
    } }
    const name = [profile?.first_name || user?.user_metadata?.first_name, profile?.last_name || user?.user_metadata?.last_name].filter(Boolean).join(' ') || profile?.username || user?.email || 'Collector';
    const initials = name.split(/\s+/).slice(0, 2).map((s: string) => s[0]?.toUpperCase()).join('');
    if (!ready)
        return <span className={styles.loading} aria-label="Checking sign-in status">
            <UserRound size={22}/>
        </span>;
    if (!user)
        return <div className={styles.root}>
            <Link href="/login" title={error || 'Sign in'} aria-label="Sign in">
                <UserRound size={22} strokeWidth={1.7}/>
            </Link>
            {error && <small role="alert">
                {error}
            </small>}
        </div>;
    return <div ref={root} className={styles.root}>
        <button type="button" className={styles.trigger} aria-label={`Signed in as ${name}. Account options`} aria-expanded={open} onClick={() => setOpen(v => !v)} title={`Signed in as ${name}`}>
            <span className={styles.avatar}>
                {avatar ? <img src={avatar} alt="" onError={() => setAvatar('')}/> : initials}
                <span className={styles.dot}/>
            </span>
            <span className={styles.signedIn}>Signed in</span>
        </button>
        {open && <div className={styles.panel}>
            <div className={styles.identity}>
                <strong>
                    {name}
                </strong>
                <small>
                    {profile?.username ? '@' + profile.username : user.email}
                </small>
                <small className={styles.status}>● Signed in</small>
            </div>
            <Link href="/my-profile"><UserRound size={17}/>My Profile</Link>
            <Link href="/my-collection"><Layers size={17}/>My Collection</Link>
            <Link href="/my-account"><Settings size={17}/>My Account</Link>
            <div className={styles.group}>Buying &amp; selling</div>
            <Link href="/my-trades"><ArrowLeftRight size={17}/>My Trades</Link>
            <Link href="/my-orders"><ShoppingBag size={17}/>My Orders</Link>
            <Link href="/my-listings"><Tag size={17}/>My Listings</Link>
            <Link href="/my-auctions"><Gavel size={17}/>My Auctions</Link>
            <Link href="/my-businesses"><Store size={17}/>My Businesses</Link>
            <Link href="/wallet"><Wallet size={17}/>My Wallet</Link>
            <Link href="/tradespace/saved"><Bookmark size={17}/>Saved Items</Link>
            {isAdmin && <><div className={styles.group}>Administration</div><Link href="/admin/business-verification"><ShieldCheck size={17}/>Administration</Link></>}
            <div className={styles.group}>Session</div>
            <button type="button" disabled={busy} onClick={() => void logout()}>
                <LogOut size={17}/>
                {busy ? 'Signing out…' : 'Sign Out'}
            </button>
            {error && <small role="alert">
                {error}
            </small>}
        </div>}
    </div>;
}
