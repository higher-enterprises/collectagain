import {createClient} from '@supabase/supabase-js';
import env from '@next/env';
env.loadEnvConfig(process.cwd());
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const token=process.env.MAPBOX_GEOCODING_TOKEN;
if(!token)throw new Error('Set MAPBOX_GEOCODING_TOKEN with permanent geocoding enabled.');
const {data,error}=await db.from('directory_locations').select('id,listing_id,address,city,region,postal_code').is('latitude',null).eq('region','CA');if(error)throw error;
for(const l of data){if(!l.address)continue;const p=new URLSearchParams({q:[l.address,l.city,l.region,l.postal_code].filter(Boolean).join(', '),country:'US',types:'address',limit:'1',permanent:'true',access_token:token});const r=await fetch('https://api.mapbox.com/search/geocode/v6/forward?'+p);if(!r.ok)throw new Error(`Geocoding HTTP ${r.status}`);const f=(await r.json()).features?.[0];if(!f||!['exact','high'].includes(f.properties?.match_code?.confidence)){console.log('Review address:',l.address);continue;}const [longitude,latitude]=f.geometry.coordinates;for(const [table,id] of [['directory_locations',l.id],['directory_listings',l.listing_id]]){const {error}=await db.from(table).update({latitude,longitude}).eq('id',id);if(error)throw error;}console.log('Mapped',l.address);}
