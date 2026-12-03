'use client';
import {useEffect,useState} from 'react';
import {watchNotifications} from './notification-realtime';
import {getSupabase} from '@/lib/supabase';
export default function NotificationUnread(){
 const [count,setCount]=useState(0);
 useEffect(()=>{const db=getSupabase();let live=true,version=0;
 async function refresh(){const n=++version;const {data:{session}}=await db.auth.getSession();if(!live||n!==version)return;if(!session){setCount(0);return;}const {count,error}=await db.from('collector_notifications').select('id',{count:'exact',head:true}).eq('recipient_id',session.user.id).is('read_at',null);if(live&&n===version&&!error)setCount(count??0);}
 const {data:{subscription}}=db.auth.onAuthStateChange(()=>{version++;setCount(0);void Promise.resolve().then(refresh);});const stop=watchNotifications(refresh);const timer=setInterval(refresh,15000);window.addEventListener('ca-notifications-changed',refresh);void refresh();return()=>{live=false;stop();clearInterval(timer);subscription.unsubscribe();window.removeEventListener('ca-notifications-changed',refresh);};},[]);
 return count>0?<span style={{position:'absolute',top:-6,right:-8,background:'#c65c25',color:'white',borderRadius:12,fontSize:10,padding:'2px 5px'}} aria-label={`${count} unread notifications`}>{count>99?'99+':count}</span>:null;
}
