'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Camera, ImagePlus, User, Layers, Heart, ArrowLeftRight, ShoppingBag, Users, Store, Inbox, Settings, MessageSquare, LayoutGrid, Video, Activity, Share2, List, UserPlus } from 'lucide-react';
import { uploadCollectorMedia } from '@/lib/collector-media';
import {CollectibleConsignmentBadge} from './collection-consignment';
import { useState } from 'react';
import styles from './collector-profile.module.css';
import CollectibleDrawer from './collectible-drawer';
import CommunityFeed from './community-feed';
import PublicWantList from './public-want-list';
import CollectorShowcases from './collector-showcases';

const tabs = [
    ['Posts', ''],
    ['Collections', 'collection'],
    ['Want List', 'want-list'],
    ['Trademats', 'trademats'],
];

import { getSupabase } from '@/lib/supabase';
import { Media } from './collector-account';
import { useEffect } from 'react';
type Profile = { id:string; first_name:string; last_name:string; username:string; bio:string; interests:string[]; avatar_url:string|null; banner_url:string|null; created_at:string; onboarded:boolean };
type Item = { id:string; name:string; category:string; image_url:string|null;catalog_id:string|null };

export default function CollectorProfile({ own = false, embedded = false }: { own?: boolean; embedded?: boolean }) {
    const path = usePathname();
    const key = path.startsWith('/my-collection') ? '/my-collection' : path.split('/').slice(0,3).join('/');
    return <CollectorProfileContent key={key} own={own} embedded={embedded}/>;
}
function CollectorProfileContent({ own, embedded }: { own: boolean; embedded: boolean }) {
    const pathname = usePathname();
    const base = embedded ? '/my-collection' : pathname.startsWith('/my-collection')
        ? '/my-collection'
        : pathname.split('/').slice(0, 3).join('/');
    const rawSection = (embedded ? '' : pathname.slice(base.length)).replace(/^\//, '');
    const section = rawSection === 'posts' ? '' : rawSection;
    const collection = section === 'collection' || (own && !section); 
    const [drawer,setDrawer] = useState(false);
    const [revision,setRevision] = useState(0);
    const [following, setFollowing] = useState(false);
    const [profile, setProfile] = useState<Profile|null>(null);
    const [items, setItems] = useState<Item[]>([]);
    const [viewer, setViewer] = useState('');
    const [counts, setCounts] = useState([0,0]);
    const [networkView,setNetworkView] = useState<'grid'|'list'>('grid');
    const [tradeItems,setTradeItems] = useState<Item[]>([]);
    const [tradeError,setTradeError] = useState('');
    const [circles,setCircles] = useState<Profile[]>([]);
    const [circleError,setCircleError] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        let active = true;
        setError('');
        async function load() {
            try {
                const db = getSupabase();
                const {data:{user}} = await db.auth.getUser();
                const q = db.from('profiles').select('*');
                const result = await (own ? q.eq('id',user?.id ?? '00000000-0000-0000-0000-000000000000') : q.eq('username',decodeURIComponent(base.split('/')[2] ?? ''))).maybeSingle();
                if(result.error) throw result.error;
                if(!result.data) { if(active) setError(own?'Sign in to manage your collection.':'Collector not found.'); return; }
                const p = result.data as Profile;
                const [inventory, followers, following, relation] = await Promise.all([
                    (async()=>{
                const collections = await db.from('collections').select('id').eq('owner_id',p.id).eq('is_public',true);
                if(collections.error) throw collections.error;
                const ids = (collections.data ?? []).map(c=>c.id);
                const inventory = ids.length ? await db.from('collection_items').select('id,name,category,image_url,catalog_id').in('collection_id',ids).order('created_at',{ascending:false}) : {data:[],error:null};
                if(inventory.error) throw inventory.error;
                return inventory;

                    })(),
                    db.from('collector_follows').select('*',{count:'exact',head:true}).eq('followed_id',p.id),
                    db.from('collector_follows').select('*',{count:'exact',head:true}).eq('follower_id',p.id),
                    db.from('collector_follows').select('follower_id').eq('followed_id',p.id).eq('follower_id',user?.id ?? '00000000-0000-0000-0000-000000000000').maybeSingle()
                ]);
                if(followers.error || following.error || relation.error) throw followers.error ?? following.error ?? relation.error;
                if(active) { setProfile(p); setViewer(user?.id ?? ''); setItems(inventory.data ?? []); setCounts([followers.count ?? 0,following.count ?? 0]); setFollowing(!!relation.data); }
                try { const links=await db.from('collector_follows').select('followed_id').eq('follower_id',p.id).limit(12); if(links.error) throw links.error; const ids=(links.data??[]).map(x=>x.followed_id); const people=ids.length?await db.from('profiles').select('id,first_name,last_name,username,avatar_url').in('id',ids):{data:[],error:null}; if(people.error) throw people.error; if(active){setCircles((people.data??[]) as Profile[]);setCircleError(false);} } catch {if(active){setCircles([]);setCircleError(true);}}
            } catch(e) { if(active) setError((e as Error).message ?? String(e)); }
            finally { if(active) setLoading(false); }
        }
        void load(); return ()=>{active=false;};
    },[base,own,revision]);
    useEffect(() => {
        if(section !== 'trademats' || !profile) return;
        let active=true;
        setTradeItems([]); setTradeError('');
        void (async()=>{try {const result=await getSupabase().rpc('ca_catalog_trades',{p_catalog:null}); if(result.error) throw result.error; if(active) setTradeItems((result.data??[]).filter((item:Item & {owner_id:string})=>item.owner_id===profile.id));} catch {if(active) setTradeError('Unable to load Trademats.');}})();
        return ()=>{active=false;};
    },[section,profile]);
    async function toggleFollow() {
        if(!viewer || !profile || busy || viewer === profile.id) return;
        setBusy(true); setError('');
        try {
            const db=getSupabase();
            const result=following ? await db.from('collector_follows').delete().eq('follower_id',viewer).eq('followed_id',profile.id) : await db.from('collector_follows').insert({follower_id:viewer,followed_id:profile.id});
            if(result.error) throw result.error;
            setCounts(c=>[Math.max(0,c[0]+(following?-1:1)),c[1]]); setFollowing(!following);
        } catch(e) {setError((e as Error).message ?? String(e));} finally {setBusy(false);}
    }
    async function changePhoto(file:File|undefined, field:'avatar_url'|'banner_url') { if(!file||!profile||viewer!==profile.id||busy)return; setBusy(true);setError('');try {const path=await uploadCollectorMedia(file);if(!path)return;const result=await getSupabase().from('profiles').update({[field]:path}).eq('id',profile.id);if(result.error)throw result.error;setProfile(p=>p?{...p,[field]:path}:p);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
    if(loading && !profile) return <div aria-busy="true" style={{minHeight: 480}} />;
    if(!profile) return <div className="account-card"><p>{error}</p>{own && <Link href="/login">Sign in</Link>}</div>;
    const mine=viewer===profile.id;
    const since=new Date(profile.created_at).getFullYear();
    const source=section==='trademats'?tradeItems:items;
    return (
        <main className={styles.profile}>
            {mine && !embedded && <aside className={styles.side}><nav aria-label="Account navigation">{[
                ['Profile','/my-profile',User],['Collections','/my-collection',Layers],['Want List','/my-collection/want-list',Heart],['Trademats','/tradespace/my-trademats',ArrowLeftRight],['Network','/community/collectors',Users],['Pros','/my-businesses',Store],['Inbox','/community/messages',Inbox],['Account Settings','/my-account',Settings]
            ].map(([label,href,Icon])=>{const Glyph=Icon as typeof User;return <Link key={String(label)} href={String(href)} className={label==='Profile'?styles.sideActive:''}><Glyph size={21}/>{String(label)}</Link>;})}</nav><div className={styles.promo}><h2>Build Your Collection</h2><p>Track, trade, list and connect with collectors worldwide.</p><Link href="/marketplace">Explore the Marketplace →</Link></div></aside>}
            <div className={styles.main}> <div className={styles.coverWrap}>
            {profile.banner_url ? <Media path={profile.banner_url} cls={styles.cover}/> : <img className={styles.cover} src="/images/profile/cover.svg" alt=""/>}
            {mine && <label className={styles.editCover}><ImagePlus size={17}/> Edit Header<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{void changePhoto(e.target.files?.[0],'banner_url');e.target.value='';}}/></label>}</div>
            <section className={styles.identity}><div className={styles.avatarWrap}>
                {profile.avatar_url ? <Media path={profile.avatar_url} cls={styles.avatar}/> : <img className={styles.avatar} src="/images/profile/avatar.svg" alt=""/>}
                {mine && <label className={styles.editAvatar} title="Edit profile picture"><Camera size={21}/><input aria-label="Edit profile picture" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{void changePhoto(e.target.files?.[0],'avatar_url');e.target.value='';}}/></label>}</div><div className={styles.bio}>
                    <h1>{profile.first_name} {profile.last_name}</h1>
                    <p>@{profile.username} · Collector since {since}</p>

                    <div className={styles.tags}>
                        {(profile.interests ?? []).map(tag => <span key={tag}>{tag}</span>)}
                    </div>
                </div>
                <div className={styles.identityRight}>
                    <div className={styles.actions}>
                        <Link href={mine ? '/community/messages' : `/community/messages?to=${encodeURIComponent(profile.id)}`}><MessageSquare size={16}/> Message</Link>
                        <button disabled={busy || !viewer || mine} title={mine ? 'You cannot follow your own profile' : undefined} onClick={toggleFollow}><UserPlus size={16}/>{following && !mine ? 'Following' : 'Follow'}</button>
                        <button onClick={() => navigator.clipboard.writeText(window.location.origin + base)}><Share2 size={16}/> Share</button>
                    </div>
                    <div className={styles.stats}>
                    {[[items.length, 'Items'], [counts[0], 'Followers'], [counts[1], 'Following']].map(([number, label]) => (
                        <div key={label}><strong>{number}</strong><span>{label}</span></div>
                    ))}
                    </div>
                </div>
            </section>
            <div className={styles.body}>
                <aside className={styles.summary}><h2>Collector Summary</h2><p>Collector since {since}.</p>{profile.bio && <p>{profile.bio}</p>}<div className={styles.summaryStats}>{[[items.length,'Items'],[counts[0],'Followers'],[counts[1],'Following']].map(([n,label])=><div key={label}><strong>{n}</strong><small>{label}</small></div>)}</div></aside>
                <section className={styles.content}>
                    <nav className={styles.tabs} aria-label="Collector sections">
                    {tabs.map(([label, slug], index) => { const Glyph=[MessageSquare,Layers,Heart,ArrowLeftRight][index]; return <Link key={label} href={slug ? `${base}/${slug}` : base} aria-current={section === slug ? 'page' : undefined} className={section === slug ? styles.active : ''}><Glyph size={18}/>{label.toUpperCase()}</Link>;})}
                    </nav>
                    {error && <p role="alert">{error}</p>}
                    {section === 'trademats' ? <div className={styles.panel}>{tradeError ? <p role="alert">{tradeError}</p> : !viewer ? <p>Sign in to view available trades.</p> : !source.length ? <p>No available collectibles for trade.</p> : <div className={styles.grid}>{source.map(item=><article className={styles.card} key={item.id}><div className={styles.picture}><Media path={item.image_url} catalogId={item.catalog_id} fallback="/images/profile/cards.svg"/></div><div className={styles.caption}><strong>{item.name}</strong><span>{item.category}</span></div></article>)}</div>}</div> : section === 'about' ? <div className={styles.panel}><h2>My collecting story</h2><p>{profile.bio}</p><p>{(profile.interests ?? []).join(" · ")}</p></div> : section === 'want-list' && !own ? <PublicWantList owner={profile.id}/> : section === 'boards' || section === 'want-list' ? <CollectorShowcases key={`${profile.id}-${section}`} owner={profile.id} mine={mine} items={items} section={section}/> : !collection && (section === '' || section === 'activity') ? <CommunityFeed owner={profile.id} avatar={profile.avatar_url} profileLayout hideComposer={section==='activity'}/> : !collection ? <p>This section is not yet connected.</p> : (
                        <div className={styles.grid}>
                            {!source.length && <div className={styles.emptyCollection}><p>No public collectibles yet.</p></div>}
                            {source.map(item => (
                                <article className={styles.card} key={item.id}>
                                    <div className={styles.picture}>
                                        <Media path={item.image_url} catalogId={item.catalog_id} fallback="/images/profile/cards.svg"/>
                                        {section === 'videos' && <span className={styles.play}>▶</span>}
                                    </div>
                                    <div className={styles.caption}>
                                        <strong>{item.name}</strong><CollectibleConsignmentBadge itemId={item.id}/>
                                        <span>{item.category}</span>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
                <aside className={styles.circles}><header><h2>Network</h2><div className={styles.networkControls}><button type="button" aria-label="Grid view" aria-pressed={networkView==='grid'} onClick={()=>setNetworkView('grid')}><LayoutGrid size={18}/></button><button type="button" aria-label="List view" aria-pressed={networkView==='list'} onClick={()=>setNetworkView('list')}><List size={18}/></button></div><Link href="/community/collectors">View all →</Link></header>{circleError?<p>Unable to load network.</p>:!circles.length?<p>No collectors in this network yet.</p>:<div className={networkView==='grid'?styles.networkGrid:styles.networkList}>{circles.map(person=><Link className={styles.circlePerson} key={person.id} href={`/collectors/${encodeURIComponent(person.username)}`}><span className={styles.circleAvatar}>{person.avatar_url?<Media path={person.avatar_url}/>:person.first_name?.slice(0,1)}</span><span><strong>{person.first_name}{networkView==='list'?' '+person.last_name:''}</strong>{networkView==='list'&&<small>@{person.username}</small>}</span></Link>)}</div>}</aside>
            </div>
            {mine && drawer && <CollectibleDrawer owner={profile.id} close={()=>setDrawer(false)} saved={()=>setRevision(r=>r+1)}/>}
        </div></main>
    );
}
