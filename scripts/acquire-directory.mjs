import fs from 'node:fs/promises';
const states='AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const requested=process.argv.slice(2);const selected=requested.length?requested:states;
if(selected.some(s=>!states.includes(s)))throw Error('Use two-letter state codes');
await fs.mkdir('data/directory',{recursive:true});
const categories={coins:'Coin & Stamp Dealers',stamps:'Coin & Stamp Dealers',comics:'Comic Book Stores',antiques:'Antique Stores',collectibles:'Collectibles Stores',trading_cards:'Card Shops',model:'Toy Stores',records:'Record Stores'};
for(const state of selected){
 const path=`data/directory/${state}.json`;
 try{await fs.access(path);console.log('Already acquired',state);continue;}catch{}
 const q=`[out:json][timeout:120];area["ISO3166-2"="US-${state}"]["boundary"="administrative"]->.s;(nwr["shop"~"^(coins|stamps|comics|antiques|collectibles|trading_cards|model|records)$"]["name"](area.s););out center;`;
 try{
 const res=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:q}),signal:AbortSignal.timeout(150000)});if(!res.ok)throw Error(`HTTP ${res.status}`);const raw=await res.json();if(raw.remark)throw Error(raw.remark);
 const rows=raw.elements.flatMap(e=>{const t=e.tags||{};let website=t['contact:website']||t.website||t.url||null;try{if(website&&!/^https?:\/\//i.test(website))website='https://'+website;if(website)new URL(website);}catch{website=null;}const email=t['contact:email']||t.email||null;if(!website&&!email)return [];const latitude=e.lat??e.center?.lat,longitude=e.lon??e.center?.lon;if(!Number.isFinite(latitude)||!Number.isFinite(longitude))return [];return [{source_key:`osm:${e.type}:${e.id}`,source_url:`https://www.openstreetmap.org/${e.type}/${e.id}`,name:t.name,category:categories[t.shop],city:t['addr:city']||'',region:state,postal_code:t['addr:postcode']||null,address:[t['addr:housenumber'],t['addr:street']].filter(Boolean).join(' '),website_url:website,email,phone:t['contact:phone']||t.phone||null,latitude,longitude}];});
 await fs.writeFile(path,JSON.stringify(rows,null,2));console.log(state,rows.length);
 }catch(e){console.error(state,e.message);process.exitCode=1;}
 await new Promise(r=>setTimeout(r,5000));
}
