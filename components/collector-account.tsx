'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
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
};
export function Media({ path, cls }: { path: string | null; cls?: string }) {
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
    return url ? <img className={cls} src={url} alt="Collector upload"/> : null;
}
async function upload(file: File | null, _id: string) {
    return uploadCollectorMedia(file);
}
export default function CollectorAccount() {
    const [profile, P] = useState<Profile | null>(null), [collections, C] = useState<Collection[]>([]), [items, I] = useState<Item[]>([]), [selected, S] = useState<Collection | null>(null), [message, M] = useState(''), [loading, L] = useState(true), [edit, E] = useState(false), [busy, B] = useState(false);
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
        const result = await db.from('collections').select('*').eq('owner_id', user.id).order('created_at');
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
    async function open(c: Collection) { S(c); const { data, error } = await getSupabase().from('collection_items').select('*').eq('collection_id', c.id); if (error)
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
    return <div>
        <div className="account-card">
            <Media path={profile.banner_url} cls="account-banner"/>
            <Media path={profile.avatar_url} cls="account-avatar"/>
            <h2>
                {profile.first_name} 
                {profile.last_name}
            </h2>
            <p>@{profile.username}</p>
            <p>
                {profile.bio}
            </p>
            <button className="outline" onClick={() => E(!edit)}>Edit profile</button>
            <Link href={'/collectors/' + profile.username}>Public profile</Link> 
            <button className="outline" onClick={() => void db.auth.signOut().then(() => location.assign('/login'))}>Sign out</button>
            {edit && <form className="account-form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void action(async () => { const avatar = await upload(f.get('avatar') as File, profile.id), banner = await upload(f.get('banner') as File, profile.id); const { error } = await db.from('profiles').update({ first_name: f.get('first'), last_name: f.get('last'), bio: f.get('bio'), username: String(f.get('username')).toLowerCase(), ...(avatar ? { avatar_url: avatar } : {}), ...(banner ? { banner_url: banner } : {}) }).eq('id', profile.id); if (error)
                throw error; E(false); }); }}>
                <label>First name<input name="first" defaultValue={profile.first_name} required/></label>
                <label>Last name<input name="last" defaultValue={profile.last_name} required/></label>
                <label>Username<input name="username" pattern="[a-zA-Z0-9_]{3,30}" defaultValue={profile.username} required/></label>
                <label>Bio<textarea name="bio" defaultValue={profile.bio}/></label>
                <label>Profile photo<input type="file" name="avatar" accept="image/jpeg,image/png,image/webp"/></label>
                <label>Cover photo<input type="file" name="banner" accept="image/jpeg,image/png,image/webp"/></label>
                <button className="primary" disabled={busy}>Save profile</button>
            </form>}
        </div>
        {message && <p role="status">
            {message}
        </p>}
        <div className="account-card" id="collections">
            <h2>My collections</h2>
            <form className="account-form" onSubmit={e => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form); void action(async () => { const cover = await upload(f.get('cover') as File, profile.id); const { error } = await db.from('collections').insert({ owner_id: profile.id, name: f.get('name'), description: f.get('description'), cover_url: cover, is_public: f.get('public') === 'on' }); if (error)
                throw error; form.reset(); }); }}>
                <label>New collection name<input name="name" required maxLength={150}/></label>
                <label>Description<textarea name="description"/></label>
                <label>Cover image<input name="cover" type="file" accept="image/jpeg,image/png,image/webp"/></label>
                <label>
                    <span><input style={{ width: 'auto' }} type="checkbox" name="public"/> Public collection</span>
                </label>
                <button className="primary" disabled={busy}>Create collection</button>
            </form>
            <div className="account-grid">
                {collections.map(c => <div className="account-card" key={c.id}>
                    <Media path={c.cover_url}/>
                    <h3>
                        {c.name}
                    </h3>
                    <p>
                        {c.is_public ? 'Public' : 'Private'}
                    </p>
                    <button className="outline" onClick={() => void open(c)}>Manage items</button>
                    <button className="outline" disabled={busy} onClick={() => void action(async () => { const { error } = await db.from('collections').update({ is_public: !c.is_public }).eq('id', c.id); if (error)
                        throw error; })}>
                        {c.is_public ? 'Make private' : 'Publish'}
                    </button>
                    <button disabled={busy} onClick={() => { if (confirm('Delete this collection and all its items?'))
                        void action(async () => { const { error } = await db.from('collections').delete().eq('id', c.id); if (error)
                    throw error; S(null); }); }}>Delete</button>
                </div>)}
            </div>
        </div>
        {selected && <div className="account-card">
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
                    <Media path={i.image_url}/>
                    <h3>
                        {i.name}
                    </h3>
                    <p>{i.category} · {i.year}</p>
                    <button disabled={busy} onClick={() => { if (confirm('Remove this collectible?'))
                        void action(async () => { const { error } = await db.from('collection_items').delete().eq('id', i.id); if (error)
                    throw error; await open(selected); }); }}>Remove</button>
                </div>)}
            </div>
        </div>}
    </div>;
}
