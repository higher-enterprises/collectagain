'use client';

import { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { uploadCollectorMedia } from '@/lib/collector-media';
import MarketplacePreferences from './marketplace-preferences';
import NotificationPreferences from './notification-preferences';
import styles from './collector-account.module.css';

type Profile = { id: string; first_name: string; last_name: string; username: string; bio: string };

export default function MyAccount() {
    const [profile, setProfile] = useState<Profile | null>(null);
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        async function load() {
            try {
                const db = getSupabase();
                const { data: { user } } = await db.auth.getUser();
                if (!user) throw new Error('Sign in required.');
                setEmail(user.email ?? '');
                const { data, error } = await db.from('profiles').select('id,first_name,last_name,username,bio').eq('id', user.id).single();
                if (error) throw error;
                setProfile(data);
            } catch (e) { setMessage(String((e as Error).message ?? e)); }
            finally { setLoading(false); }
        }
        void load();
    }, []);
    async function save(form: FormData) {
        if (!profile) return;
        setBusy(true); setMessage('');
        try {
            const avatar = await uploadCollectorMedia(form.get('avatar') as File);
            const banner = await uploadCollectorMedia(form.get('banner') as File);
            const { error } = await getSupabase().from('profiles').update({
                first_name: form.get('first'), last_name: form.get('last'), username: String(form.get('username')).toLowerCase(), bio: form.get('bio'),
                ...(avatar ? { avatar_url: avatar } : {}), ...(banner ? { banner_url: banner } : {})
            }).eq('id', profile.id);
            if (error) throw error;
            setMessage('Profile saved.');
        } catch (e) { setMessage(String((e as Error).message ?? e)); }
        finally { setBusy(false); }
    }
    return <div className={styles.root}>
        <div className={styles.hero}><div className={styles.copy}><span className={styles.eyebrow}>MY ACCOUNT</span><h1>Account settings.</h1><p>Manage your personal information, profile and preferences.</p></div><div className={styles.art}><div className={styles.tile}><Settings /></div></div></div>
        <p role="status">{message}</p>
        {loading ? <p>Loading account…</p> : profile && <>
            <section className="account-card"><h2>Personal information &amp; public profile</h2>
                <form className="account-form" onSubmit={e => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
                    <label>Email<input value={email} readOnly /></label>
                    <label>First name<input name="first" defaultValue={profile.first_name} required /></label>
                    <label>Last name<input name="last" defaultValue={profile.last_name} required /></label>
                    <label>Username<input name="username" defaultValue={profile.username} pattern="[a-zA-Z0-9_]{3,30}" required /></label>
                    <label>Bio<textarea name="bio" defaultValue={profile.bio} /></label>
                    <label>Profile photo<input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" /></label>
                    <label>Cover photo<input name="banner" type="file" accept="image/jpeg,image/png,image/webp" /></label>
                    <button className="primary" disabled={busy}>Save changes</button>
                </form>
            </section>
            <MarketplacePreferences />
            <section className="account-card"><h2>Notifications</h2><NotificationPreferences /></section>
            <section className="account-card"><h2>Security</h2><form className="account-form" onSubmit={async e => {
                e.preventDefault(); const form = e.currentTarget; const password = String(new FormData(form).get('password')); setBusy(true);
                try { const { error } = await getSupabase().auth.updateUser({ password }); if (error) throw error; form.reset(); setMessage('Password updated.'); }
                catch (e) { setMessage(String((e as Error).message ?? e)); } finally { setBusy(false); }
            }}><label>New password<input type="password" name="password" minLength={12} required autoComplete="new-password" /></label><button className="outline" disabled={busy}>Change password</button></form></section>
        </>}
    </div>;
}
