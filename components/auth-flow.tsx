'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getSupabase } from '@/lib/supabase';
import { categories } from '@/lib/catalog';
export default function AuthFlow({ mode }: {
    mode: string;
}) {
    const router = useRouter();
    const [step, S] = useState(0), [first, F] = useState(''), [last, L] = useState(''), [email, E] = useState(''), [password, P] = useState(''), [username, U] = useState(''), [interests, I] = useState<string[]>([]), [collection, C] = useState(''), [message, M] = useState(''), [busy, B] = useState(false), [ready, R] = useState(mode !== 'reset-password');
    useEffect(() => { if (mode === 'reset-password') {
        try {
            const db = getSupabase();
            const { data: { subscription } } = db.auth.onAuthStateChange((event, session) => { if (event === 'PASSWORD_RECOVERY' || session)
                R(true); });
            return () => subscription.unsubscribe();
        }
        catch (e) {
            M(String(e));
        }
    } }, [mode]);
    async function submit(e: React.FormEvent) { e.preventDefault(); M(''); if (mode === 'register' && step === 0) {
        S(1);
        return;
    } if (mode === 'onboarding' && step < 2) {
        S(step + 1);
        return;
    } B(true); try {
        const db = getSupabase();
        const origin = window.location.origin;
        if (mode === 'register') {
            const { data, error } = await db.auth.signUp({ email, password, options: { data: { first_name: first, last_name: last }, emailRedirectTo: origin + '/auth/callback' } });
            if (error)
                throw error;
            router.push(data.session ? '/onboarding' : '/verify');
        }
        else if (mode === 'login') {
            const { data, error } = await db.auth.signInWithPassword({ email, password });
            if (error)
                throw error;
            const { data: profile } = await db.from('profiles').select('onboarded').eq('id', data.user.id).maybeSingle();
            const next = new URLSearchParams(window.location.search).get('next');
            const safeNext = next && /^\/(?!\/)[a-zA-Z0-9/_-]+$/.test(next) ? next : null;
            const { data: membership } = await db.rpc('ca_membership_level');
            router.replace(safeNext || (membership === 'member' || membership === 'admin' ? (profile?.onboarded ? '/' : '/onboarding') : '/my-account'));
        }
        else if (mode === 'forgot-password') {
            const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: origin + '/reset-password' });
            if (error)
                throw error;
            M('If an account exists, check your email for a reset link.');
        }
        else if (mode === 'reset-password') {
            const { error } = await db.auth.updateUser({ password });
            if (error)
                throw error;
            await db.auth.signOut();
            router.push('/login');
        }
        else if (mode === 'onboarding') {
            const { data: { user } } = await db.auth.getUser();
            if (!user) {
                router.push('/login');
                return;
            }
            const { error } = await db.from('profiles').update({ username: username.toLowerCase(), interests, onboarded: false }).eq('id', user.id);
            if (error)
                throw error;
            const { data: level } = await db.rpc('ca_membership_level');
            if (collection.trim() && (level === 'member' || level === 'admin')) {
                const { error } = await db.from('collections').insert({ owner_id: user.id, name: collection.trim() });
                if (error)
                    throw error;
            }
            const done = await db.from('profiles').update({ onboarded: true }).eq('id', user.id);
            if (done.error)
                throw done.error;
            router.push('/my-account');
        }
    }
    catch (e) {
        M(e instanceof Error ? e.message : String((e as {
            message?: string;
        }).message ?? e));
    }
    finally {
        B(false);
    } }
    const titles: Record<string, string> = { login: 'Welcome back.', register: step === 0 ? 'What’s your name?' : 'Create your account.', onboarding: ['Choose your collector name.', 'What do you collect?', 'Create your first collection.'][step], verify: 'Check your email.', 'forgot-password': 'Find your account.', 'reset-password': 'Choose a new password.' };
    return <div className={mode === 'login' ? "auth-form ca-collector-login" : "auth-form"}>
        <div className="eyebrow">COLLECT AGAIN</div>
        <h2>
            {titles[mode]}
        </h2>
        {mode === 'verify' ? <>
            <p>Open the verification link sent to your email to continue.</p>
            <Link className="auth-secondary" href="/login">Back to sign in</Link>
        </> : <form onSubmit={submit}>
            {(mode === 'register' || mode === 'onboarding') && <div className="auth-progress">Step {step + 1} of {mode === 'register' ? 2 : 3}</div>}
            {mode === 'register' && step === 0 ? <>
                <label>First name<input required autoComplete="given-name" value={first} onChange={e => F(e.target.value)}/></label>
                <label>Last name<input required autoComplete="family-name" value={last} onChange={e => L(e.target.value)}/></label>
            </> : mode === 'onboarding' ? step === 0 ? <label>Username<input required pattern="[a-zA-Z0-9_]{3,30}" value={username} onChange={e => U(e.target.value)}/><small>3–30 letters, numbers or underscores.</small></label> : step === 1 ? <div className="interest-grid">
                {categories.map(c => <button type="button" key={c} className={interests.includes(c) ? 'chosen' : ''} onClick={() => I(old => old.includes(c) ? old.filter(x => x !== c) : [...old, c])}>
                    {c}
                </button>)}
            </div> : <label>Collection name (optional)<input value={collection} onChange={e => C(e.target.value)} placeholder="My vintage toys"/></label> : <>
                {mode !== 'reset-password' && <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e => E(e.target.value)}/></label>}
                {mode !== 'forgot-password' && <label>Password<input required type="password" minLength={mode === 'login' ? 1 : 8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => P(e.target.value)}/></label>}
            </>}
            {message && <p role="status" className="auth-message">
                {message}
            </p>}
            <button className="auth-primary" disabled={busy || !ready}>
                {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'forgot-password' ? 'Send reset link' : mode === 'reset-password' ? 'Save password' : mode === 'onboarding' && step === 2 ? 'Finish' : mode === 'register' && step === 1 ? 'Create account' : 'Continue'}
            </button>
            {step > 0 && <button type="button" className="auth-secondary" onClick={() => S(step - 1)}>Back</button>}
        </form>}
        {mode === 'login' && <>
            <Link className="ca-forgot" href="/forgot-password">Forgot password?</Link>
            <Link className="auth-secondary" href="/waitlist">Join the waiting list</Link><Link className="ca-login-link" href="/marketplace"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>Explore as a guest</Link><a className="ca-login-link" href="https://business.collectagain.com"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 9l2-5h14l2 5v3H3zM5 12v8h14v-8M10 20v-5h4v5"/></svg>Claim your business</a>
        </>}
        {mode === 'register' && <Link href="/login">Already have an account? Sign in</Link>}
        {mode === 'forgot-password' && <Link href="/login">Back to sign in</Link>}
    </div>;
}
