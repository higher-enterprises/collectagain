import 'server-only';
import {createClient} from '@supabase/supabase-js';
import type {Listing} from './directory';
export async function getDirectory():Promise<Listing[]> {
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key) throw new Error('Supabase is not configured');
 const db=createClient(url,key,{global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})},auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await db.from('directory_listings').select('*').eq('published',true).order('featured',{ascending:false}).order('name').limit(500);
 if(error) throw new Error(error.message);
 return data as Listing[];
}
