import { createClient } from '@supabase/supabase-js';
import { StreamClient } from '@stream-io/node-sdk';
import { NextResponse } from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(req:Request){
 try {
 const token=req.headers.get('authorization')?.replace(/^Bearer /i,'');
 if(!token)return json({error:'Sign in to use the community feed.'},401);
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:{user}}=await db.auth.getUser(token); if(!user)return json({error:'Sign in again.'},401);
 const {data:p}=await db.from('profiles').select('id,username,first_name,last_name,onboarded').eq('id',user.id).single();
 if(!p?.onboarded)return json({error:'Complete your collector profile first.'},403);
 const key=process.env.NEXT_PUBLIC_STREAM_API_KEY,secret=process.env.STREAM_API_SECRET;
 if(!key||!secret)return json({error:'Stream is not configured.'},503);
 const stream=new StreamClient(key,secret); const feeds=stream.feeds;
 const b=await req.json(); const mine=user.id;
 await stream.upsertUsers([{id:mine,name:`${p.first_name} ${p.last_name}`.trim()||p.username}]);
 const service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!service)return json({error:'Media database is not configured.'},503);
 const admin=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,service,{auth:{persistSession:false}});
 const check=(r:{error:unknown})=>{if(r.error)throw r.error;};
 if(b.action==='items'){
 const r=await db.from('collection_items').select('id,name,category,collections!inner(owner_id,is_public)').eq('collections.owner_id',mine).eq('collections.is_public',true).order('name').limit(200);check(r);return json({items:r.data??[]});
 }
 if(b.action==='post'){
 const shared=Array.isArray(b.items)?[...new Set<string>(b.items)]:[];
 if(shared.length>4||shared.some(x=>typeof x!=='string'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(x)))return json({error:'Invalid collectible selection.'},400);
 if(shared.length){const r=await db.from('collection_items').select('id,collections!inner(owner_id,is_public)').eq('collections.owner_id',mine).eq('collections.is_public',true).in('id',shared);check(r);if(r.data?.length!==shared.length)return json({error:'Only your public collectibles can be shared.'},403);}

 const text=typeof b.text==='string'?b.text.trim():'';
 const images=Array.isArray(b.images)?[...new Set<string>(b.images)]:[];
 const link=typeof b.link==='string'?b.link.trim():'';
 if(text.length>2000||images.length>4||(!text&&!images.length&&!link&&!shared.length))return json({error:'Add text, a link or up to four images.'},400);
 if(link){try{if(!['http:','https:'].includes(new URL(link).protocol)||link.length>2000)throw Error();}catch{return json({error:'Enter a valid HTTP or HTTPS link.'},400);}}
 if(images.some(x=>typeof x!=='string'||!/^cloudinary:[0-9a-f-]{36}$/i.test(x)))return json({error:'Invalid image.'},400);
 const assetIds=images.map(x=>x.slice(11));
 if(assetIds.length){const r=await admin.from('collector_media_assets').select('id').eq('owner_id',mine).eq('resource_type','image').in('id',assetIds);check(r);if(r.data?.length!==assetIds.length)return json({error:'Image ownership check failed.'},403);}
 const row=await admin.from('community_post_details').insert({owner_id:mine,body:text,link:link||null,shared_items:shared}).select('id').single();check(row);const id=row.data!.id;
 if(assetIds.length)check(await admin.from('community_post_images').insert(assetIds.map(asset_id=>({post_id:id,asset_id}))));
 const result=await feeds.addActivity({type:'post',feeds:[`user:${mine}`],text:text||'Shared a collectible or media',user_id:mine,custom:{collectagain_post_id:id}});
 const activity=(result as unknown as {activity?:{id:string}}).activity;
 check(await admin.from('community_post_details').update({published:true,stream_id:activity?.id??null}).eq('id',id));return json({ok:true});
 }
 if(['like','comment','edit','delete'].includes(b.action)){
 const r=await admin.from('community_post_details').select('*').eq('id',b.id).eq('published',true).eq('deleted',false).maybeSingle();check(r);const post=r.data;if(!post)return json({error:'Post unavailable.'},404);
 if(b.action==='like'){if(b.liked===true)check(await admin.from('community_post_likes').upsert({post_id:post.id,owner_id:mine}));else check(await admin.from('community_post_likes').delete().eq('post_id',post.id).eq('owner_id',mine));}
 if(b.action==='comment'){const body=typeof b.text==='string'?b.text.trim():'';if(!body||body.length>1000)return json({error:'Enter 1–1000 characters.'},400);if(b.parent){const parent=await admin.from('community_post_comments').select('id,parent_id').eq('id',b.parent).eq('post_id',post.id).maybeSingle();check(parent);if(!parent.data||parent.data.parent_id)return json({error:'Reply to a top-level comment.'},400);}check(await admin.from('community_post_comments').insert({post_id:post.id,owner_id:mine,body,parent_id:b.parent||null}));}
 if(b.action==='edit'||b.action==='delete'){if(post.owner_id!==mine)return json({error:'Not your post.'},403);if(b.action==='delete'){check(await admin.from('community_post_details').update({deleted:true}).eq('id',post.id));}else {const body=typeof b.text==='string'?b.text.trim():'';if(!body||body.length>2000)return json({error:'Enter 1–2000 characters.'},400);check(await admin.from('community_post_details').update({body}).eq('id',post.id));}}
 return json({ok:true});
 }
 if(b.action==='read'){
 let ids:string[]=[mine];
 if(b.owner){const {data}=await db.from('profiles').select('id').eq('id',b.owner).eq('onboarded',true).maybeSingle();if(!data)return json({error:'Collector unavailable.'},404);ids=[data.id];}
 else {const {data,error}=await db.from('collector_follows').select('followed_id').eq('follower_id',mine).limit(30);if(error)throw error;ids.push(...(data??[]).map(x=>x.followed_id));}
 if(!b.owner&&b.mode==='discover'){const r=await db.from('community_post_details').select('id,stream_id').eq('published',true).eq('deleted',false).order('created_at',{ascending:false}).order('id',{ascending:false}).range(0,Math.min(119,Math.max(29,Number(b.limit)||29)));check(r);const posts=await Promise.all((r.data??[]).map(x=>enrich({id:x.stream_id||x.id,custom:{collectagain_post_id:x.id}})));return json({posts:posts.filter(Boolean),viewer:mine});}
 const results=await Promise.all(ids.map(async id=>{return (await feeds.feed('user',id).getOrCreate({user_id:id})).activities??[];}));
 const posts=results.flat().filter(a=>a.type==='post').sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,30);
 async function enrich(a:unknown){
 const id=(a as unknown as {custom?:{collectagain_post_id?:string}}).custom?.collectagain_post_id;
 if(!id)return a;
 const r=await admin.from('community_post_details').select('*,community_post_images(asset_id),community_post_likes(owner_id),community_post_comments(id,body,owner_id,created_at,parent_id)').eq('id',id).maybeSingle();check(r);const d=r.data;if(!d||!d.published||d.deleted)return null;
 const profile=await db.from('profiles').select('username,avatar_url,first_name,last_name').eq('id',d.owner_id).maybeSingle();
 const items=d.shared_items?.length?await db.from('collection_items').select('id,name,category,image_url,collections!inner(owner_id,is_public)').in('id',d.shared_items).eq('collections.owner_id',d.owner_id).eq('collections.is_public',true):{data:[]};
 return {...(a as object),user:{id:d.owner_id,name:profile.data?`${profile.data.first_name} ${profile.data.last_name}`.trim(): 'Collector'},items:items.data??[],detailId:d.id,ownerId:d.owner_id,text:d.body,created_at:d.created_at,link:d.link,images:d.community_post_images.map((x:{asset_id:string})=>'cloudinary:'+x.asset_id),likes:d.community_post_likes.length,liked:d.community_post_likes.some((x:{owner_id:string})=>x.owner_id===mine),comments:d.community_post_comments,profile:profile.data};
 }
 const enriched=await Promise.all(posts.map(enrich));
 return json({posts:enriched.filter(Boolean),viewer:mine});
 }
 return json({error:'Unknown action.'},400);
 }catch(e){console.error('Community feed request failed',e instanceof Error?e.name:'error');return json({error:'Community feed unavailable. Check Stream Feeds v3 configuration.'},502);}
}
