import {readFileSync} from 'node:fs';
const defs=JSON.parse(readFileSync(new URL('./definitions.json',import.meta.url),'utf8'));
const env=process.env;
const shop=(env.SHOPIFY_STORE_DOMAIN||'collectagain.myshopify.com').toLowerCase();
const version=env.SHOPIFY_API_VERSION||'2026-10';
const apply=process.argv.includes('--apply');
if(shop!=='collectagain.myshopify.com') throw Error('Wrong store: '+shop);
if(!/^\d{4}-\d{2}$/.test(version)) throw Error('Invalid API version');
let token=env.SHOPIFY_ADMIN_ACCESS_TOKEN;
if(env.SHOPIFY_CLIENT_ID && env.SHOPIFY_CLIENT_SECRET){
 const r=await fetch(`https://${shop}/admin/oauth/access_token`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'client_credentials',client_id:env.SHOPIFY_CLIENT_ID,client_secret:env.SHOPIFY_CLIENT_SECRET})});
 if(!r.ok) throw Error(`Token exchange failed: HTTP ${r.status}`);
 token=(await r.json()).access_token;
}
if(!token) throw Error('Missing Admin API credentials');
async function gql(query,variables={}){
 const r=await fetch(`https://${shop}/admin/api/${version}/graphql.json`,{method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Access-Token':token},body:JSON.stringify({query,variables})});
 if(!r.ok) throw Error(`GraphQL HTTP ${r.status}`);
 const j=await r.json(); if(j.errors?.length) throw Error(JSON.stringify(j.errors)); return j.data;
}
const existing=new Map(); let after=null;
do {const {metafieldDefinitions:d}=await gql(`query($after:String){metafieldDefinitions(ownerType:PRODUCT,first:100,after:$after){nodes{namespace key type{name}} pageInfo{hasNextPage endCursor}}}`,{after}); for(const n of d.nodes) existing.set(`${n.namespace}.${n.key}`,n); after=d.pageInfo.hasNextPage?d.pageInfo.endCursor:null;}while(after);
const missing=[], conflicts=[]; let matched=0;
for(const d of defs){const key=`${d.namespace}.${d.key}`, e=existing.get(key); if(!e){missing.push(d);console.log('MISSING',key,d.proposed_type);}else if(e.type.name!==d.proposed_type){conflicts.push(key);console.log('TYPE CONFLICT',key,e.type.name,'expected',d.proposed_type);}else matched++;}
console.log({shop,matched,missing:missing.length,conflicts:conflicts.length});
if(!apply){console.log('Audit only. No changes.');process.exit(0);}
if(conflicts.length) throw Error('Resolve or review type conflicts before applying. Existing definitions preserved.');
for(const d of missing){const {metafieldDefinitionCreate:r}=await gql(`mutation($definition:MetafieldDefinitionInput!){metafieldDefinitionCreate(definition:$definition){createdDefinition{id} userErrors{field message}}}`,{definition:{name:d.label,namespace:d.namespace,key:d.key,type:d.proposed_type,ownerType:'PRODUCT'}});if(r.userErrors.length)throw Error(`${d.key}: ${JSON.stringify(r.userErrors)}`);console.log('CREATED',d.key);}
console.log('Complete. Run audit again.');
