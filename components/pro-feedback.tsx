'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import {reviewLabels,type Experience} from '@/lib/pros';
import s from './pros.module.css';

type Review={id:string;author_id:string;experience:Experience;rating:number;body:string;business_reply:string|null;
 transaction_verified:boolean;created_at:string};

export default function ProFeedback({listingId,onSummary}:{listingId:string;onSummary:(text:string)=>void}){
 const [reviews,R]=useState<Review[]>([]),[filter,F]=useState(''),[manager,M]=useState(false);
 const [uid,U]=useState(''),[open,O]=useState(''),[error,E]=useState(''),[notice,N]=useState(''),[busy,B]=useState(false);
 const load=useCallback(async()=>{
   const db=getSupabase();
   const [result,role,user]=await Promise.all([
     db.from('pro_reviews').select('*').eq('listing_id',listingId).order('created_at',{ascending:false}),
     db.rpc('ca_business_manager',{l:listingId}),db.auth.getUser(),
   ]);
   if(result.error){E(result.error.message);return;}
   const rows:Review[]=result.data??[];
   R(rows);M(Boolean(role.data));U(user.data.user?.id??'');
   onSummary(rows.length?`${(rows.reduce((sum,r)=>sum+r.rating,0)/rows.length).toFixed(1)} / 5 · ${rows.length} ${rows.length===1?'review':'reviews'}`:'');
 },[listingId,onSummary]);
 useEffect(()=>{void load();},[load]);
 async function submit(e:FormEvent<HTMLFormElement>,action:string,review?:string){
   e.preventDefault();if(busy)return;
   const form=e.currentTarget,data=new FormData(form),comment=String(data.get('comment')||'').trim();
   if(!comment)return;
   B(true);E('');N('');
   try{
     const params=action==='feedback'?{l:listingId,kind:data.get('experience'),stars:Number(data.get('rating')),comment}
       :action==='correction'?{l:listingId,comment}:{r:review,comment};
     const result=await getSupabase().rpc('ca_pro_'+action,params);
     if(result.error)throw result.error;
     form.reset();O('');N(action==='correction'?'Correction submitted.':'Feedback saved.');
     if(action!=='correction')await load();
   }catch(e){E((e as Error).message);}finally{B(false);}
 }
 const mine=reviews.find(r=>r.author_id===uid);
 return <section className={s.panel} id="feedback">
   <h2>Collector feedback</h2>
   <div className={s.actions}>
     {!manager&&<button className={s.secondary} type="button" onClick={()=>O(open==='review'?'':'review')}>{mine?'Edit my review':'Write a review'}</button>}
     <button className={s.secondary} type="button" onClick={()=>O(open==='correction'?'':'correction')}>Suggest a correction</button>
   </div>
   {open==='review'&&<form className={s.form} onSubmit={e=>void submit(e,'feedback')}>
     <label>What did you do?<select name="experience" defaultValue={mine?.experience??'visit'}>
       {Object.entries(reviewLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
     </select></label>
     <label>Rating<select name="rating" defaultValue={mine?.rating??5}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label>
     <label>Your experience<textarea name="comment" required maxLength={2000} defaultValue={mine?.body??''}/></label>
     <button className={s.button} disabled={busy}>Save review</button>
   </form>}
   {open==='correction'&&<form className={s.form} onSubmit={e=>void submit(e,'correction')}>
     <label>What needs updating?<textarea name="comment" required maxLength={2000}/></label>
     <button className={s.button} disabled={busy}>Submit correction</button>
   </form>}
   {error&&<p role="alert" className={s.error}>{error}</p>}
   {notice&&<p role="status">{notice}</p>}
   {reviews.length>0&&<label className={s.form}>Filter by experience
     <select value={filter} onChange={e=>F(e.target.value)}><option value="">All experiences</option>
       {Object.entries(reviewLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
     </select>
   </label>}
   {!reviews.filter(r=>!filter||r.experience===filter).length&&<p className={s.muted}>No reviews for this selection yet.</p>}
   <div className={s.stack}>{reviews.filter(r=>!filter||r.experience===filter).map(r=><article key={r.id} className={s.review}>
     <strong>{r.rating} / 5 · {reviewLabels[r.experience]}</strong>
     <p className={s.muted}>{r.author_id===uid?'Your review':'Collector'} · {new Date(r.created_at).toLocaleDateString()}
       {r.transaction_verified&&' · Exchange marked complete'}</p>
     <p className={s.preserve}>{r.body}</p>
     {r.business_reply&&<p className={s.preserve}><strong>Business reply</strong><br/>{r.business_reply}</p>}
     {manager&&<form className={s.form} onSubmit={e=>void submit(e,'review_reply',r.id)}>
       <label>Business reply<textarea name="comment" required maxLength={2000} defaultValue={r.business_reply??''}/></label>
       <button className={s.secondary} disabled={busy}>Save reply</button>
     </form>}
   </article>)}</div>
 </section>;
}
