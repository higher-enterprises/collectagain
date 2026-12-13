import fs from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';
import env from '@next/env';env.loadEnvConfig(process.cwd());
const apply=process.argv.includes('--apply');const publish=process.argv.includes('--publish');
const dir='data/directory';const rows=(await Promise.all((await fs.readdir(dir)).filter(x=>/^[A-Z]{2}\.json$/.test(x)).map(async x=>JSON.parse(await fs.readFile(`${dir}/${x}`,'utf8'))))).flat();
const normalize=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const key=r=>[normalize(r.name),normalize(r.city),r.region,normalize(r.address)].join('|');
const unique=new Map();for(const r of rows){if(!r.name||!r.source_key||(!r.website_url&&!r.email))continue;unique.set(key(r),r);}
console.log(`${rows.length} acquired; ${unique.size} unique candidates; ${apply?'IMPORT':'DRY RUN'}`);if(!apply)process.exit(0);
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const check=({data,error})=>{if(error)throw Error(error.message);return data;};
const existing=[];for(let i=0;;i+=500){const page=check(await db.from('directory_listings').select('id,name,city,region,website_url,email,directory_locations(address)').order('id').range(i,i+499));existing.push(...page);if(page.length<500)break;}
for(const r of unique.values()){
 const prior=check(await db.from('directory_import_sources').select('listing_id').eq('source_key',r.source_key).maybeSingle());if(prior)continue;
 const matches=existing.filter(x=>normalize(x.name)===normalize(r.name)&&x.region===r.region&&normalize(x.city)===normalize(r.city));
 if(matches.length){console.log('Review existing match',r.name,r.city);continue;}
 const slug=normalize(r.name)+'-'+r.region.toLowerCase()+'-'+r.source_key.replaceAll(':','-');
 const {source_key,source_url,address,...fields}=r;
 let listing=check(await db.from('directory_listings').select('id').eq('slug',slug).maybeSingle());
 if(!listing)listing=check(await db.from('directory_listings').insert({...fields,slug,published:false,is_demo:false,online_only:false,country:'US'}).select('id').single());
 const locations=check(await db.from('directory_locations').select('id').eq('listing_id',listing.id).limit(1));if(!locations.length)check(await db.from('directory_locations').insert({listing_id:listing.id,address,city:r.city,region:r.region,postal_code:r.postal_code,latitude:r.latitude,longitude:r.longitude,country:'US'}));
 let domain=null;try{domain=new URL(r.website_url).hostname.replace(/^www\./,'');}catch{}
 if(publish)check(await db.from('directory_listings').update({published:true}).eq('id',listing.id));
 check(await db.from('directory_import_sources').insert({source_key,source_url,listing_id:listing.id,website_domain:domain}));existing.push({...r,id:listing.id});console.log('Imported',r.name,r.region);
}
