'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import styles from './collector-profile.module.css';
import CollectibleDrawer from './collectible-drawer';
import CommunityFeed from './community-feed';
import CollectorShowcases from './collector-showcases';

const tabs = [
    ['Collection', ''],
    ['Boards', 'boards'],
    ['Posts', 'posts'],
    ['Videos', 'videos'],
    ['Want List', 'want-list'],
    ['About', 'about'],
];

import { getSupabase } from '@/lib/supabase';
import { Media } from './collector-account';
import { useEffect } from 'react';
type Profile = { id:string; first_name:string; last_name:string; username:string; bio:string; interests:string[]; avatar_url:string|null; banner_url:string|null; created_at:string; onboarded:boolean };
type Item = { id:string; name:string; category:string; image_url:string|null };

export default function CollectorProfile({ own = false }: { own?: boolean }) {
    const pathname = usePathname();
    const base = pathname.startsWith('/my-collection')
        ? '/my-collection'
        : pathname.split('/').slice(0, 3).join('/');
    const section = pathname.slice(base.length).replace(/^\//, '');
    const title = tabs.find(([, slug]) => slug === section)?.[0] ?? 'Collection';
    const [drawer,setDrawer] = useState(false);
    const [revision,setRevision] = useState(0);
    const [following, setFollowing] = useState(false);
    const [sort, setSort] = useState('recent');
    const [list, setList] = useState(false);
    const [profile, setProfile] = useState<Profile|null>(null);
    const [items, setItems] = useState<Item[]>([]);
    const [viewer, setViewer] = useState('');
    const [counts, setCounts] = useState([0,0]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        let active = true;
        if(!drawer) { setLoading(true); setProfile(null); setItems([]); } setError('');
        async function load() {
            try {
                const db = getSupabase();
                const {data:{user}} = await db.auth.getUser();
                const q = db.from('profiles').select('*');
                const result = await (own ? q.eq('id',user?.id ?? '00000000-0000-0000-0000-000000000000') : q.eq('username',decodeURIComponent(base.split('/')[2] ?? ''))).maybeSingle();
                if(result.error) throw result.error;
                if(!result.data) { if(active) setError(own?'Sign in to manage your collection.':'Collector not found.'); return; }
                const p = result.data as Profile;
                const collections = await db.from('collections').select('id').eq('owner_id',p.id);
                if(collections.error) throw collections.error;
                const ids = (collections.data ?? []).map(c=>c.id);
                const inventory = ids.length ? await db.from('collection_items').select('id,name,category,image_url').in('collection_id',ids).order('created_at',{ascending:false}) : {data:[],error:null};
                if(inventory.error) throw inventory.error;
                const [followers, following, relation] = await Promise.all([
                    db.from('collector_follows').select('*',{count:'exact',head:true}).eq('followed_id',p.id),
                    db.from('collector_follows').select('*',{count:'exact',head:true}).eq('follower_id',p.id),
                    db.from('collector_follows').select('follower_id').eq('followed_id',p.id).eq('follower_id',user?.id ?? '00000000-0000-0000-0000-000000000000').maybeSingle()
                ]);
                if(followers.error || following.error || relation.error) throw followers.error ?? following.error ?? relation.error;
                if(active) { setProfile(p); setViewer(user?.id ?? ''); setItems(inventory.data ?? []); setCounts([followers.count ?? 0,following.count ?? 0]); setFollowing(!!relation.data); }
            } catch(e) { if(active) setError((e as Error).message ?? String(e)); }
            finally { if(active) setLoading(false); }
        }
        void load(); return ()=>{active=false;};
    },[base,own,revision]);
    async function toggleFollow() {
        if(!viewer || !profile || busy) return;
        setBusy(true); setError('');
        try {
            const db=getSupabase();
            const result=following ? await db.from('collector_follows').delete().eq('follower_id',viewer).eq('followed_id',profile.id) : await db.from('collector_follows').insert({follower_id:viewer,followed_id:profile.id});
            if(result.error) throw result.error;
            setCounts(c=>[Math.max(0,c[0]+(following?-1:1)),c[1]]); setFollowing(!following);
        } catch(e) {setError((e as Error).message ?? String(e));} finally {setBusy(false);}
    }
    if(loading) return <p>Loading collector…</p>;
    if(!profile) return <div className="account-card"><p>{error}</p>{own && <Link href="/login">Sign in</Link>}</div>;
    const mine=viewer===profile.id;
    const since=new Date(profile.created_at).getFullYear();
    const highlights=Object.entries(items.reduce<Record<string,number>>((a,i)=>{a[i.category]=(a[i.category]??0)+1;return a;},{}));
    const sorted=sort==='name'?[...items].sort((a,b)=>a.name.localeCompare(b.name)):items;
    return (
        <main className={styles.profile}>
            {profile.banner_url ? <Media path={profile.banner_url} cls={styles.cover}/> : <div className={styles.cover} style={{background:"#eee4d8"}}/>}
            <section className={styles.identity}>
                {profile.avatar_url ? <Media path={profile.avatar_url} cls={styles.avatar}/> : <div className={styles.avatar} style={{background:"#e6d8c9"}}/>}
                <div className={styles.bio}>
                    <h1>{profile.first_name} {profile.last_name}</h1>
                    <p>@{profile.username} · Collector since {since}</p>
                    <p>{profile.bio}</p>
                    <div className={styles.tags}>
                        {profile.interests.map(tag => <span key={tag}>{tag}</span>)}
                    </div>
                </div>
                <div className={styles.stats}>
                    {[[items.length, 'Items'], [counts[0], 'Followers'], [counts[1], 'Following']].map(([number, label]) => (
                        <div key={label}><strong>{number}</strong><span>{label}</span></div>
                    ))}
                </div>
                <div className={styles.actions}>
                    {mine ? <Link href="/my-collection/settings">Edit profile</Link> : <button disabled={busy || !viewer} onClick={toggleFollow}>{following ? 'Following' : 'Follow'}</button>}
                    {!mine && viewer && <Link href={`/community/messages?to=${encodeURIComponent(profile.id)}`}>Message</Link>}
                    <button onClick={() => navigator.clipboard.writeText(window.location.href)}>Share</button>
                </div>
            </section>
            <nav className={styles.tabs} aria-label="Collector sections">
                {tabs.map(([label, slug]) => (
                    <Link key={label} href={slug ? `${base}/${slug}` : base} className={section === slug ? styles.active : ''}>{label}</Link>
                ))}
            </nav>
            <div className={styles.body}>
                <aside>
                    <section className={styles.panel}>
                        <h2>About This Collector</h2>
                        <p>Collector since {since}</p>
                        <p>{profile.interests.join(" · ")}</p>
                        <p>{profile.bio}</p>
                        <Link href={`${base}/about`}>View Full About →</Link>
                    </section>
                    <section className={styles.panel}>
                        <h2>Collection Highlights</h2>
                        {highlights.map(([label, count]) => (
                            <div className={styles.highlight} key={label}><span>{label}</span><strong>{count}</strong></div>
                        ))}
                    </section>
                </aside>
                <section className={styles.content}>
                    <div className={styles.toolbar}>
                        <h2>{section ? title : 'My Collection'}</h2>
                        {mine && !section && <><button className={styles.addCollectible} onClick={()=>setDrawer(true)}>+ Add Collectible</button><Link href="/my-collection/settings#collections">Manage collections</Link></>}{error && <p role="alert">{error}</p>}
                        {!section && <div className={styles.controls}>
                            <button onClick={() => setList(!list)}>{list ? 'Grid view' : 'List view'}</button>
                            <select aria-label="Sort items" value={sort} onChange={event => setSort(event.target.value)}>
                                <option value="recent">Recently added</option>
                                <option value="name">Name A–Z</option>
                            </select>
                        </div>}
                    </div>
                    {section === 'about' ? <div className={styles.panel}><h2>My collecting story</h2><p>{profile.bio}</p><p>{profile.interests.join(" · ")}</p></div> : section === 'boards' || section === 'want-list' ? <CollectorShowcases key={`${profile.id}-${section}`} owner={profile.id} mine={mine} items={items} section={section}/> : section === 'posts' ? <CommunityFeed owner={profile.id}/> : section ? <p>This section is not yet connected.</p> : (
                        <div className={list ? styles.list : styles.grid}>
                            {!sorted.length && <div className={styles.emptyCollection}><h3>{mine ? "Your collection starts here" : "No public collectibles yet"}</h3>{mine && <><p>Add your first collectible and start building your collection.</p><button className={styles.addCollectible} onClick={()=>setDrawer(true)}>+ Add Your First Collectible</button></>}</div>}
                            {sorted.map(item => (
                                <article className={styles.card} key={item.id}>
                                    <div className={styles.picture}>
                                        <Media path={item.image_url}/>
                                        {section === 'videos' && <span className={styles.play}>▶</span>}
                                    </div>
                                    <div className={styles.caption}>
                                        <strong>{item.name}</strong>
                                        <span>{item.category}</span>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>
            {mine && drawer && <CollectibleDrawer owner={profile.id} close={()=>setDrawer(false)} saved={()=>setRevision(r=>r+1)}/>}
        </main>
    );
}
