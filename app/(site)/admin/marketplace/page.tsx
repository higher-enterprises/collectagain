'use client';

import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import styles from '@/components/pros.module.css';

export default function MarketplaceAdministration() {
    const [allowed, setAllowed] = useState<boolean | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        let active = true;
        async function verify() {
            try {
                const { data, error } = await getSupabase().rpc('ca_membership_level');
                if (active) setAllowed(!error && data === 'admin');
            } catch {
                if (active) setAllowed(false);
            }
        }
        void verify();
        return () => { active = false; };
    }, []);

    async function synchronize() {
        setBusy(true);
        setMessage('Synchronizing Shopify inventory…');
        try {
            const { data: { session }, error } = await getSupabase().auth.getSession();
            if (error || !session) throw new Error('Sign in required.');
            const response = await fetch('/api/admin/marketplace/sync', {
                method: 'POST',
                headers: { Authorization: `Bearer ${session.access_token}` }
            });
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.error || 'Synchronization failed.');
            setMessage(`Inventory synchronized. ${result.count} product(s) imported.`);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Synchronization failed.');
        } finally {
            setBusy(false);
        }
    }

    return (
        <main className={styles.page}>
            <section className={styles.panel}>
                <h1>Marketplace Administration</h1>
                {allowed === null ? <p>Checking access…</p> : !allowed ? <p>Administrator access required.</p> : (
                    <>
                        <h2>Shopify Inventory</h2>
                        <p>Refresh the Collect Again marketplace from Shopify.</p>
                        <button type="button" className={styles.button} disabled={busy} onClick={() => void synchronize()}>
                            {busy ? 'Synchronizing…' : 'Sync Inventory Now'}
                        </button>
                        <p role="status">{message}</p>
                    </>
                )}
            </section>
        </main>
    );
}
