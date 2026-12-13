'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { getSupabase } from '@/lib/supabase';
import styles from './pros.module.css';

export default function ProOnboardingAuth({ children, returnPath = "/business/login" }: { children: ReactNode; returnPath?: string }) {
    const [ready, setReady] = useState(false);
    const [signedIn, setSignedIn] = useState(false);
    const [register, setRegister] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    useEffect(() => {
        const db = getSupabase();
        const { data: { subscription } } = db.auth.onAuthStateChange((_event, session) => {
            setSignedIn(Boolean(session));
            setReady(true);
        });
        return () => subscription.unsubscribe();
    }, []);
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const email = String(form.get('email'));
        const password = String(form.get('password'));
        setBusy(true);
        setMessage('');
        try {
            const db = getSupabase();
            const result = register ? await db.auth.signUp({ email, password, options: {
                data: { first_name: form.get('first'), last_name: form.get('last') },
                emailRedirectTo: (window.location.hostname === "localhost" ? window.location.origin : "https://business.collectagain.com") + returnPath + window.location.search,
            } }) : await db.auth.signInWithPassword({ email, password });
            if (result.error) throw result.error;
            if (!result.data.session) setMessage('Check your email to verify your account and return to this business application.');
        } catch (error) {
            setMessage((error as Error).message);
        } finally { setBusy(false); }
    }
    if (!ready) return <p>Checking account…</p>;
    if (signedIn) return <>{children}</>;
    return <div>
        <h2>{register ? 'Create your free business account' : 'Sign in to continue'}</h2>
        <form className={styles.form} onSubmit={submit}>
            {register && <><label>First name<input name="first" required autoComplete="given-name" /></label><label>Last name<input name="last" required autoComplete="family-name" /></label></>}
            <label>Business email<input name="email" type="email" required autoComplete="email" /></label>
            <label>Password<input name="password" type="password" minLength={register ? 8 : 1} required autoComplete={register ? 'new-password' : 'current-password'} /></label>
            <button className={styles.button} disabled={busy}>{register ? 'Create free account' : 'Sign in'}</button>
            <button type="button" className={styles.secondary} onClick={() => { setRegister(!register); setMessage(''); }}>{register ? 'Already have an account? Sign in' : 'Create an account instead'}</button>
        </form>
        {message && <p role="status">{message}</p>}
    </div>;
}
