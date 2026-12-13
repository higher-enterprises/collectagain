'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import ProOnboardingAuth from '@/components/pro-onboarding-auth';
import { getSupabase } from '@/lib/supabase';
import { groups } from '@/lib/directory';
import { ProLocationFields, proLocationValues } from '@/components/pro-location-settings';
import { saveDraft, loadDraft, clearDraft } from './draft';
import s from '@/components/pros.module.css';
import w from './wizard.module.css';

type Candidate = { id: string; slug: string; name: string; city: string; region: string; postal_code: string };



export default function Page() {
    const db = getSupabase();
    const [step, setStep] = useState(0);
    const [account, setAccount] = useState<string | null>(null);
    const [authReady, setAuthReady] = useState(false);
    const [resumeReady, setResumeReady] = useState(false);
    const [draftFound, setDraftFound] = useState(false);
    const [password, setPassword] = useState('');
    async function accountNext() {
        setBusy(true); setMessage('');
        try {
            await saveDraft({chosen,details,representative,evidence,files,authorized});
            const r = await db.auth.signInWithPassword({email:representative.email.trim(),password});
            if(r.error) throw r.error;
            setAccount(r.data.user?.email ?? null); setPassword('');
        } catch(err) {setMessage((err as Error).message);} finally {setBusy(false);}
    }
    const [results, setResults] = useState<Candidate[]>([]);
    const [chosen, setChosen] = useState<Candidate | null>(null);
    const [details, setDetails] = useState<Record<string, unknown>>({});
    const [evidence, setEvidence] = useState('');
    const [files, setFiles] = useState<File[]>([]);
    const [representative, setRepresentative] = useState({name:'', role:'Owner', email:'', phone:''});
    const [authorized, setAuthorized] = useState(false);
    function addFiles(incoming: File[]) {
        if (incoming.some(f => !['application/pdf','image/jpeg','image/png'].includes(f.type) || f.size > 10485760 || !f.size)) { setMessage('Choose PDF, JPG or PNG documents up to 10 MB each.'); return; }
        if (files.length + incoming.length > 5) { setMessage('Upload up to five documents.'); return; }
        setFiles(old => [...old, ...incoming]); setMessage('');
    }
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    const [searched, setSearched] = useState(false);
    useEffect(() => {

        void (async()=>{
            const params=new URLSearchParams(window.location.search);
            const code=params.get('code');
            if(code) { const result=await db.auth.exchangeCodeForSession(code); if(result.error) setMessage(result.error.message); }
            const {data:{user}}=await db.auth.getUser();
            setAccount(user?.email??null); setAuthReady(true);
            const draft=await loadDraft();
            if(draft){setDraftFound(true);setChosen(draft.chosen);setDetails(draft.details);setRepresentative(draft.representative);setEvidence(draft.evidence);setFiles(draft.files);setAuthorized(draft.authorized);setStep(6);setResumeReady(true);return;}
            setResumeReady(true);
            const slug=params.get('claim');
            if(slug){const r=await db.from('directory_listings').select('id,slug,name,city,region,postal_code').eq('slug',slug).eq('published',true).eq('is_demo',false).maybeSingle();if(r.data){setChosen(r.data);setStep(2);}}
        })().catch(err=>{setMessage(String(err));setAuthReady(true);setResumeReady(true);});
        const { data: { subscription } } = db.auth.onAuthStateChange(() => { setTimeout(() => void db.auth.getUser().then(({data})=>{setAccount(data.user?.email??null);setAuthReady(true);}), 0); });
        return () => subscription.unsubscribe();
    }, []);
    async function candidates(name: string, zip = '', phone = '', city = '') {
        const r = await db.rpc('ca_business_matches', { q: name, z: zip, ph: phone, ct: city });
        if (r.error) throw r.error;
        setResults(r.data ?? []); setSearched(true);
        return r.data ?? [];
    }
    async function search(e: FormEvent<HTMLFormElement>) {
        e.preventDefault(); setBusy(true); setMessage('');
        const f = new FormData(e.currentTarget);
        try { await candidates(String(f.get('q')), String(f.get('zip')), '', String(f.get('city'))); }
        catch (err) { setMessage((err as Error).message); }
        finally { setBusy(false); }
    }
    function choose(r: Candidate) { setChosen(r); setStep(2); setMessage(''); }
    async function newDetails(e: FormEvent<HTMLFormElement>) {
        e.preventDefault(); setBusy(true); setMessage('');
        const f = new FormData(e.currentTarget);
        const p = { ...proLocationValues(f), name: String(f.get('name')), category: String(f.get('category')) };
        setDetails(p);
        try {
            const matches = await candidates(p.name, String(f.get('zip')), String(f.get('phone')), String(f.get('city')));
            setStep(matches.length ? 5 : 2);
        } catch (err) { setMessage((err as Error).message); }
        finally { setBusy(false); }
    }
    async function submit() {
        if (!files.length || !authorized || busy) return;
        setBusy(true); setMessage('');
        try {
            const { data: { user } } = await db.auth.getUser();
            if (!user) throw Error('Sign in required');
            if (user.email?.trim().toLowerCase() !== representative.email.trim().toLowerCase()) throw Error('Sign in with the representative email before submitting.');
            const documents = [];
            for (const file of files) {
                const path = `${user.id}/${crypto.randomUUID()}`;
                const upload = await db.storage.from('business-proof').upload(path, file, { contentType: file.type });
                if (upload.error) throw upload.error;
                documents.push({path, name:file.name});
            }
            const r = await db.rpc('ca_submit_claim_documents', { l: chosen?.id ?? null, p: details, e: evidence || 'Authorized business representative', representative, documents });
            if (r.error) throw r.error;
            await clearDraft(); setDraftFound(false); setFiles([]); setStep(4);
        } catch (err) { setMessage((err as Error).message); }
        finally { setBusy(false); }
    }
    const matches = results.map(r => <div className={w.result} key={r.id}><div><strong>{r.name}</strong><small>{r.city}, {r.region} {r.postal_code}</small></div><button className={s.secondary} onClick={() => choose(r)}>Claim</button></div>);
    const current = step === 4 ? 4 : step === 6 ? 3 : step === 3 ? 2 : step === 2 ? 1 : 0;

    if (!authReady || !resumeReady) return <main className={w.shell}><p role="status">Checking your account…</p></main>;
    if (!account && !draftFound) return <main className={w.shell}><header className={w.header}><Link className={`logo ${w.logo}`} href="/business/login">collect<br/>again<span>.</span></Link></header><div className={w.center}><section className={`${s.panel} ${w.panel}`}><ProOnboardingAuth returnPath="/business/verify"><p>Opening your application…</p></ProOnboardingAuth>{message && <p role="alert">{message}</p>}</section></div></main>;
    return <main className={w.shell}>
        <header className={w.header}><Link className={`logo ${w.logo}`} href="/business/login" aria-label="Collect Again Business Center">collect<br/>again<span>.</span></Link>
        <ol className={w.steps} aria-label="Application progress">{['Business','Confirm','Verify','Account','Submitted'].map((label,i)=><li key={label} aria-current={i===current?'step':undefined} data-done={i<current}><span>{i<current?'✓':i+1}</span><small>{label}</small></li>)}</ol></header>
        <div className={w.center}><div className={`${w.content} ${step===3?w.wide:""}`}>
        <section className={`${s.panel} ${w.panel}`}>
            {step===0 && <p className={w.eyebrow}>Claim your business</p>}
            <h2>{['Find your business', 'Business information', 'Confirm your business', 'Verify your business', 'Application received', 'Possible existing listings', 'Your account'][step]}</h2>
            {step === 0 && <><form className={s.form} onSubmit={search}>
                <label>Business name<input name="q" required minLength={2} /></label><label>City (optional)<input name="city" /></label><label>ZIP (optional)<input name="zip" /></label><button className={s.button} disabled={busy}>Find my business</button>
            </form>{searched && <div className={w.results}>{matches}</div>}{searched && !results.length && <p>No matching listings found.</p>}<button className={s.secondary} onClick={() => { setChosen(null); setStep(1); }}>Create a new listing</button></>}
            {step === 1 && <form className={s.form} onSubmit={newDetails}><label>Business name<input name="name" required maxLength={150} defaultValue={String(details.name ?? '')} /></label><label>Category<select name="category">{groups.map(g => <optgroup key={g.name} label={g.name}>{g.items.map(c => <option key={c}>{c}</option>)}</optgroup>)}</select></label><ProLocationFields /><button className={s.button} disabled={busy}>Check for existing listings</button></form>}
            {step === 5 && <><p>These businesses may already be listed. Select yours, or continue if none are correct. An administrator will review potential duplicates.</p><div className={w.results}>{matches}</div><button className={s.secondary} onClick={() => { setChosen(null); setStep(2); }}>None of these is my business</button></>}
            {step === 2 && <><h3>{chosen?.name ?? String(details.name)}</h3><p>{chosen?.city ?? String(details.city)}, {chosen?.region ?? String(details.state)}</p><p>Ownership must be verified before you can manage this profile.</p><div className={w.nav}><button className={s.secondary} onClick={()=>setStep(chosen?0:1)}>Previous</button><button className={s.button} onClick={()=>setStep(3)}>Next</button></div></>}
            {step === 3 && <form className={s.form} onSubmit={e=>{e.preventDefault(); if(!files.length){setMessage('Add at least one supporting document.');return;} setMessage('');setBusy(true);void saveDraft({chosen,details,representative,evidence,files,authorized}).then(()=>{setDraftFound(true);setStep(6);}).catch(err=>setMessage(String(err))).finally(()=>setBusy(false));}}>
                <div className={w.summary}><strong>{chosen?.name ?? String(details.name)}</strong><p>{chosen?.city ?? String(details.city)}, {chosen?.region ?? String(details.state)} {chosen?.postal_code ?? String(details.zip ?? '')}</p></div>
                <h3>Authorized representative</h3><div className={w.fields}>
                <label>Full name<input required maxLength={150} value={representative.name} onChange={e=>setRepresentative({...representative,name:e.target.value})}/></label>
                <label>Relationship<select value={representative.role} onChange={e=>setRepresentative({...representative,role:e.target.value})}>{['Owner','Co-owner','Manager','Authorized representative'].map(v=><option key={v}>{v}</option>)}</select></label>
                <label>Business email<input required type="email" maxLength={254} value={representative.email} onChange={e=>setRepresentative({...representative,email:e.target.value})}/></label>
                <label>Telephone<input required type="tel" maxLength={40} value={representative.phone} onChange={e=>setRepresentative({...representative,phone:e.target.value})}/></label></div>
                <h3>Supporting documentation</h3><p>Business license, seller’s permit, registration or proof of authorization. PDF, JPG or PNG; up to five files, 10 MB each.</p>
                <label className={w.drop} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();addFiles(Array.from(e.dataTransfer.files));}}>Drag documents here or browse<input type="file" multiple accept="application/pdf,image/jpeg,image/png" onChange={e=>{addFiles(Array.from(e.target.files??[]));e.target.value='';}}/></label>
                {files.map((f,i)=><div className={w.result} key={i}><span>{f.name} · {Math.ceil(f.size/1024)} KB</span><button type="button" className={s.secondary} onClick={()=>{const url=URL.createObjectURL(f);window.open(url,'_blank','noopener,noreferrer');setTimeout(()=>URL.revokeObjectURL(url),60000);}}>Preview</button><button type="button" className={s.secondary} onClick={()=>setFiles(old=>old.filter((_,j)=>j!==i))}>Remove</button></div>)}
                <label>Additional information (optional)<textarea maxLength={1800} value={evidence} onChange={e=>setEvidence(e.target.value)}/></label>
                <label className={w.authorization}><input type="checkbox" required checked={authorized} onChange={e=>setAuthorized(e.target.checked)}/> I am authorized to represent this business.</label>
                <div className={w.nav}><button type="button" className={s.secondary} onClick={()=>setStep(2)}>Previous</button><button className={s.button} disabled={busy}>Next</button></div>
            </form>}
            {step === 6 && <><p>{account ? `Connect ${chosen?.name ?? String(details.name)} to your account (${account}).` : `Sign in with your existing account (${representative.email}).`}</p>
                {!account && <form className={s.form} onSubmit={e=>{e.preventDefault();void accountNext();}}><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className={s.button} disabled={busy}>Sign in</button><Link href="/forgot-password">Forgot password?</Link><button type="button" className={s.secondary} onClick={async()=>{if(window.confirm('Discard this saved application and start again?')){await clearDraft();window.location.assign('/business/verify');}}}>Start a new application</button></form>}
                {account && account.toLowerCase() !== representative.email.trim().toLowerCase() && <p role="alert">The signed-in email must match the representative email. Go back to correct it or switch accounts.</p>}
                {account && <button className={s.secondary} disabled={busy} onClick={async()=>{await saveDraft({chosen,details,representative,evidence,files,authorized});setDraftFound(true);await db.auth.signOut();setAccount(null);}}>Switch account</button>}
                <div className={w.nav}><button className={s.secondary} disabled={busy} onClick={()=>setStep(3)}>Previous</button>{account && <button className={s.button} disabled={busy||account.toLowerCase()!==representative.email.trim().toLowerCase()} onClick={()=>void submit()}>Submit application</button>}</div></>}
            {step === 4 && <><p>Thank you. Your business verification application has been submitted.</p><Link className={s.button} href="/pros/my-businesses">Go to Business Owner Dashboard</Link></>}
            {message && <p role="alert">{message}</p>}
        </section>
        </div></div>
    </main>;
}
