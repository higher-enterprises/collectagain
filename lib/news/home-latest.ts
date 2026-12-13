import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { unstable_cache } from 'next/cache';
export type HomeHeadline = {id:string;title:string;category_slug:string;published_at:string;publisher:string;image?:string|null};
export const homeLatestNews = unstable_cache(async ():Promise<HomeHeadline[]> => {
    const url=process.env.NEWS_SUPABASE_URL;
    const key=process.env.NEWS_SUPABASE_SERVICE_ROLE_KEY;
    if(!url || !key) throw new Error('News database credentials missing');
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})}});
    const {data,error}=await db.rpc('home_latest_news');
    if(error) throw error;
    const rows = (data ?? []) as HomeHeadline[];
    if (!rows.length) return rows;
    // Optional enrichment: preserve headlines if thumbnail lookup fails.
    const stories = await db.from('news_stories').select('id,thumbnail_url,feed_id').in('id',rows.map(row=>row.id)).eq('status','published');
    if (stories.error || !stories.data?.length) return rows;
    const feedIds = [...new Set(stories.data.map(row=>row.feed_id).filter(Boolean))];
    if (!feedIds.length) return rows;
    const feeds = await db.from('news_feeds').select('id,allow_thumbnail').in('id',feedIds);
    if (feeds.error) return rows;
    const allowed = new Set((feeds.data ?? []).filter(row=>row.allow_thumbnail).map(row=>row.id));
    const images = new Map<string,string>();
    for (const story of stories.data) {
      if (!allowed.has(story.feed_id) || !story.thumbnail_url) continue;
      try { const u = new URL(story.thumbnail_url); if (u.protocol === 'https:' || u.protocol === 'http:') images.set(story.id,u.href); } catch {}
    }
    return rows.map(row=>({...row,image:images.get(row.id) ?? null}));
},['home-latest-news-v2'],{revalidate:300,tags:['newsroom']});
