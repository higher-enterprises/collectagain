'use client';
import {useEffect,useState} from 'react';
import {getSupabase} from '@/lib/supabase';
import CollectorShowcases from '@/components/collector-showcases';
export default function Page(){const [owner,setOwner]=useState(''),[ready,setReady]=useState(false);useEffect(()=>{let live=true;void getSupabase().auth.getUser().then(({data})=>{if(live){setOwner(data.user?.id??'');setReady(true);}});return()=>{live=false;};},[]);return <section className="landing"><h2>Want List</h2>{owner?<CollectorShowcases owner={owner} mine items={[]} section="want-list"/>:ready?<p>Sign in to manage your want list.</p>:null}</section>;}
