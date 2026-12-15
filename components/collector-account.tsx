'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from './collector-account.module.css';
import {CollectibleAvailability} from './collection-consignment';
import { resolveCollectorMedia, uploadCollectorMedia } from '@/lib/collector-media';
import { getSupabase } from '@/lib/supabase';
import { categories } from '@/lib/catalog';
type Profile = {
    id: string;
    username: string;
    first_name: string;
    last_name: string;
    bio: string;
    avatar_url: string | null;
    banner_url: string | null;
    onboarded: boolean;
};
type Collection = {
    id: string;
    name: string;
    description: string;
    is_public: boolean;
    cover_url: string | null;
};
type Item = {
    id: string;
    name: string;
    category: string;
    year: number | null;
    condition: string;
    description: string;
    image_url: string | null;
    availability: string;
    catalog_id?: string | null;
};
export function Media({ path, cls, catalogId, fallback }: { path: string | null; cls?: string; catalogId?: string | null; fallback?: string }) {
    const [reference, setReference] = useState<string | null>(null);
    useEffect(() => {
        let live = true;
        setReference(null);
        if (!path && catalogId) void getSupabase().rpc('ca_reference_image', { p_catalog: catalogId }).then(result => {
            if (live && typeof result.data === 'string') setReference(result.data);
        });
        return () => { live = false; };
    }, [path, catalogId]);
    const [url, setUrl] = useState('');
    useEffect(() => {
        let active = true;
        let resolved = '';
        setUrl('');
        if (path) void resolveCollectorMedia(path).then(value => {
            resolved = value;
            if (active) setUrl(value);
            else if (value.startsWith('blob:')) URL.revokeObjectURL(value);
        }).catch(() => {});
        return () => { active = false; if (resolved.startsWith('blob:')) URL.revokeObjectURL(resolved); };
    }, [path]);
    if (!path && reference) return <figure className={cls}><img src={reference} alt="" loading="lazy"/><figcaption>Catalog image</figcaption></figure>;
    return url ? <img className={cls} src={url} alt="Collector upload"/> : fallback ? <img className={cls} src={fallback} alt=""/> : null;
}
async function upload(file: File | null, _id: string) {
    return uploadCollectorMedia(file);
}
export default function CollectorAccount() {
    const [profile, P] = useState<Profile | null>(null), [collections, C] = useState<Collection[]>([]), [items, I] = useState<Item[]>([]), [selected, S] = useState<Collection | null>(null), [message, M] = useState(''), [loading, L] = useState(true), [busy, B] = useState(false);
    const [creating, setCreating] = useState(false);
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('recent');
    const [list, setList] = useState(false);
    const visible = collections.filter(c => c.name.toLowerCase().includes(query.toLowerCase())).sort((a,b) => sort === 'name' ? a.name.localeCompare(b.name) : 0);
    async function load() { try {
        const db = getSupabase();
        const { data: { user } } = await db.auth.getUser();
        if (!user) {
            L(false);
            return;
        }
        const { data, error } = await db.from('profiles').select('*').eq('id', user.id).single();
        if (error)
            throw error;
        P(data);
        const result = await db.from('collections').select('*').eq('owner_id', user.id).order('created_at', { ascending: false });
        if (result.error)
            throw result.error;
        C(result.data ?? []);
    }
    catch (e) {
        M(String((e as {
            message?: string;
        }).message ?? e));
    }
    finally {
        L(false);
    } }
    useEffect(() => { void load(); }, []);
    async function open(c: Collection) { S(c); I([]); const { data, error } = await getSupabase().from('collection_items').select('*').eq('collection_id', c.id); if (error)
        M(error.message);
    else
        I(data ?? []); }
    async function action(fn: () => Promise<void>) { B(true); M(''); try {
        await fn();
        await load();
    }
    catch (e) {
        M(String((e as {
            message?: string;
        }).message ?? e));
    }
    finally {
        B(false);
    } }
    if (loading)
        return <p>Loading your account…</p>;
    if (!profile)
        return <div className="account-card"><h2>Make a home for your collection.</h2><p>
            {message || 'Sign in or create a collector account.'}
        </p><Link href="/login">Sign in</Link> · <Link href="/register">Join Collect Again</Link></div>;
    if (!profile.onboarded)
        return <div className="account-card">
            <Link href="/onboarding">Finish setting up your collector profile</Link>
        </div>;
    const db = getSupabase();
    return (
        <div className={styles.root}>
            <header className={styles.hero}>
                <div className={styles.copy}>
                    <span className={styles.eyebrow}>MY COLLECTIONS</span>
                    <h1>Make it your collection.</h1>
                    <p>Organize, manage and share the collectibles that matter to you.</p>
                </div>
                <div className={styles.art} aria-hidden="true">
                    <div className={styles.orbit} />
                    <div className={styles.tile}><CollectionIcon /></div>
                    <div className={styles.smallTile}><CollectionIcon /></div>
                </div>
            </header>
        {message && <p role="status">
            {message}
        </p>}
        <section className={styles.collections} id="collections">
            <div className={styles.toolbar}>
                <div><h2>My collections</h2><p>{collections.length} {collections.length === 1 ? 'collection' : 'collections'}</p></div>
                <div className={styles.controls}>
                    <Link href="/my-collection/set-builder">Set Builder</Link>
                    <button className="primary" onClick={() => setCreating(!creating)} aria-expanded={creating}>{creating ? 'Cancel' : '+ Create collection'}</button>
                </div>
            </div>
            {creating && <div className={styles.formPanel}><form className="account-form" onSubmit={e => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); void action(async () => { const cover = await upload(f.get('cover') as File, profile.id); const { error } = await db.from('collections').insert({ owner_id: profile.id, name: f.get('name'), description: f.get('description'), cover_url: cover, is_public: f.get('public') === 'on' }); if (error)
                throw error; form.reset(); setCreating(false); }); }}>
                <label>New collection name<input name="name" required maxLength={150}/></label>
                <label>Description<textarea name="description"/></label>
                <label>Cover image<input name="cover" type="file" accept="image/jpeg,image/png,image/webp"/></label>
                <label>
                    <span><input style={{ width: 'auto' }} type="checkbox" name="public"/> Public collection</span>
                </label>
                <button className="primary" disabled={busy}>Create collection</button>
            </form></div>}
            <div className={styles.filters}>
                <input aria-label="Search collections" placeholder="Search your collections" value={query} onChange={e => setQuery(e.target.value)} />
                <select aria-label="Sort collections" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Recently created</option><option value="name">Name A–Z</option></select>
                <button className="outline" onClick={() => setList(!list)}>{list ? 'Grid view' : 'List view'}</button>
                <Link href="/tradespace/want-lists">Want lists</Link>
                <button className="outline" onClick={() => {
                    const url = URL.createObjectURL(new Blob([JSON.stringify(collections, null, 2)], {type:'application/json'}));
                    const a = document.createElement('a'); a.href = url; a.download = 'collections.json'; a.click(); URL.revokeObjectURL(url);
                }}>Export collections</button>
            </div>
            <div className={list ? styles.listGrid : styles.grid}>
                {!collections.length && <p>No collections yet. Create a collection to get started.</p>}
                {visible.map(c => <article className={styles.card} key={c.id}>
                    <div className={styles.cover}><CollectionIcon /><Media path={c.cover_url}/></div>
                    <div className={styles.cardBody}>
                    <h3>
                        {c.name}
                    </h3>
                    <span className={styles.visibility}>{c.is_public ? 'Public' : '🔒 Private'}</span>
                    <div className={styles.cardActions}>
                    <button className="outline" onClick={() => void open(c)}>Manage items</button>
                    <button className="outline" disabled={busy} onClick={() => void action(async () => { const { error } = await db.from('collections').update({ is_public: !c.is_public }).eq('id', c.id).eq('owner_id', profile.id); if (error)
                        throw error; })}>
                        {c.is_public ? 'Make private' : 'Publish'}
                    </button>
                    <button disabled={busy} onClick={() => { if (confirm('Delete this collection and all its items?'))
                        void action(async () => { const { error } = await db.from('collections').delete().eq('id', c.id).eq('owner_id', profile.id); if (error)
                    throw error; S(null); }); }}>Delete</button>
                    </div>
                    </div>
                </article>)}
            </div>
        </section>
        {selected && <div className="account-card">
            <button className="outline" onClick={() => { S(null); I([]); }}>Close collection</button>
            <h2>
                {selected.name}
            </h2>
            <form className="account-form" onSubmit={e => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); void action(async () => { const image = await upload(f.get('image') as File, profile.id); const { error } = await db.from('collection_items').insert({ collection_id: selected.id, name: f.get('name'), category: f.get('category'), year: f.get('year') ? Number(f.get('year')) : null, condition: f.get('condition'), description: f.get('description'), image_url: image, availability: f.get('availability') }); if (error)
                throw error; form.reset(); await open(selected); }); }}>
                <label>Collectible name<input name="name" required maxLength={200}/></label>
                <label>Category<select name="category">
                    {categories.map(c => <option key={c}>
                        {c}
                    </option>)}
                </select></label>
                <label>Year<input type="number" min="1" max="2100" name="year"/></label>
                <label>Condition<input name="condition"/></label>
                <label>Description<textarea name="description"/></label>
                <label>Photo<input type="file" name="image" accept="image/jpeg,image/png,image/webp"/></label>
                <label>Availability<select name="availability">
                    <option value="collection">Collection only</option>
                    <option value="trade">Open to trade</option>
                    <option value="sale">For sale</option>
                </select></label>
                <button className="primary" disabled={busy}>Add collectible</button>
            </form>
            <div className="account-grid">
                {items.map(i => <div key={i.id} className="account-card">
                    <Media path={i.image_url} catalogId={i.catalog_id}/>
                    <h3>
                        {i.name}
                    </h3>
                    <p>{i.category} · {i.year}</p>
                    <CollectibleAvailability itemId={i.id} availability={i.availability} onChange={async()=>{await open(selected);}}/>
                    <button disabled={busy} onClick={() => { if (confirm('Remove this collectible?'))
                        void action(async () => { const { error } = await db.from('collection_items').delete().eq('id', i.id); if (error)
                    throw error; await open(selected); }); }}>Remove</button>
                </div>)}
            </div>
        </div>}
        </div>
    );
}

function CollectionIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m12 3 9 5-9 5-9-5 9-5Z" />
            <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
        </svg>
    );
}
