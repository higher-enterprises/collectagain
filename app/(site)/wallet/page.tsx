import { Wallet } from 'lucide-react';

export default function WalletPage() {
    return (
        <main style={{ maxWidth: 1000, margin: '32px auto', padding: '0 24px' }}>
            <h1 style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Wallet size={28} strokeWidth={1.7} />
                My Wallet
            </h1>
            <p>Manage your consignment earnings, payouts and future transactions.</p>
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginTop: 24 }}>
                {['Available balance', 'Pending proceeds', 'Reserved for trades'].map((label) => (
                    <article key={label} className="account-card" style={{ padding: 24, border: '1px solid #e5e7eb', borderRadius: 16 }}>
                        <p>{label}</p>
                        <h2>—</h2>
                    </article>
                ))}
            </section>
            <section className="account-card" style={{ marginTop: 24, padding: 24 }}>
                <h2>Recent activity</h2>
                <p>Wallet preview. Financial accounts and transactions are not enabled yet.</p>
            </section>
        </main>
    );
}
