import {yearMatches} from '../eras';
import {validSubcategory, ebaySportAspect} from '../collectible-subcategories';
import { categories } from './categories';
import type { AuctionProvider, AuctionQuery, AuctionResult, Auction } from './types';
const campaignId=()=>process.env.EBAY_CAMPAIGN_ID?.trim()||process.env.EBAY_AFFILIATE_CAMPAIGN_ID?.trim();
let token: {value:string; expires:number}|undefined;
let pending:Promise<string>|undefined;
async function accessToken():Promise<string>{
 if(token && token.expires>Date.now()+60000) return token.value;
 if(pending) return pending;
 pending=(async()=>{
 const id=process.env.EBAY_CLIENT_ID?.trim(), secret=process.env.EBAY_CLIENT_SECRET?.trim();
 if(!id||!secret) throw new Error('Auction credentials are not configured.');
 const res=await fetch('https://api.ebay.com/identity/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(`${id}:${secret}`).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'client_credentials',scope:'https://api.ebay.com/oauth/api_scope'}),cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!res.ok) { const detail=await res.json().catch(()=>null) as {error?:string}|null; const code=detail?.error; console.error('eBay OAuth failed', {status:res.status,code:typeof code==='string'&&/^[a-z_]+$/.test(code)?code:'unknown'}); throw new Error(`eBay authentication failed (${res.status}).`); }
 const data=await res.json(); if(typeof data.access_token!=='string') throw new Error('Invalid eBay token response.');
 token={value:data.access_token,expires:Date.now()+Number(data.expires_in)*1000}; return token.value;
 })(); try{return await pending}finally{pending=undefined}
}
type Item={seller?:{username?:string};itemId:string;title:string;image?:{imageUrl:string};currentBidPrice?:{value:string;currency:string};bidCount?:number;condition?:string;itemEndDate?:string;itemLocation?:{city?:string;stateOrProvince?:string;country?:string};itemAffiliateWebUrl?:string;buyingOptions?:string[];categories?:{categoryId:string}[]};
function safeUrl(value?:string){try{const u=new URL(value||'');return u.protocol==='https:'&&(u.hostname==='ebay.com'||u.hostname.endsWith('.ebay.com'))?u.href:undefined}catch{return undefined}}
async function browse(path:string,reference:string){
 const campaign=campaignId();
 if(!campaign)throw new Error('Auction affiliate campaign is not configured.');
 const access=await accessToken();
 const res=await fetch('https://api.ebay.com/buy/browse/v1/'+path,{
   headers:{
     Authorization:'Bearer '+access,
     'X-EBAY-C-MARKETPLACE-ID':'EBAY_US',
     'X-EBAY-C-ENDUSERCTX':`affiliateCampaignId=${encodeURIComponent(campaign)},affiliateReferenceId=${encodeURIComponent(reference)}`,
   },
   cache:'no-store',signal:AbortSignal.timeout(15000),
 });
 if(res.status===401)token=undefined;
 return res;
}

function toAuction(item:Item,category?:string):Auction|null{
 const url=safeUrl(item.itemAffiliateWebUrl);
 if(!url||!item.buyingOptions?.includes('AUCTION'))return null;
 return {
   providerId:'ebay',providerName:'eBay',seller:item.seller?.username,id:item.itemId,title:item.title,image:item.image?.imageUrl,
   bid:item.currentBidPrice?.value,currency:item.currentBidPrice?.currency,bidCount:item.bidCount,condition:item.condition,endsAt:item.itemEndDate,
   location:[item.itemLocation?.city,item.itemLocation?.stateOrProvince,item.itemLocation?.country].filter(Boolean).join(', '),url,
   category:category??categories.find(c=>item.categories?.some(x=>x.categoryId===c[1]))?.[0]??'Collectibles',
 };
}

export async function getEbayDealerAuction(id:string,seller:string,reference:string){
 if(!/^v1\|[0-9]{1,20}\|[0-9]{1,20}$/.test(id))return null;
 const res=await browse('item/'+encodeURIComponent(id),reference);
 if(res.status===404||res.status===410)return null;
 if(!res.ok)throw new Error(`eBay item lookup failed (${res.status}).`);
 const item=await res.json() as Item;
 if(item.seller?.username?.toLowerCase()!==seller.toLowerCase())return null;
 const end=item.itemEndDate?Date.parse(item.itemEndDate):NaN;
 if(Number.isFinite(end)&&end<=Date.now())return null;
 return toAuction(item);
}

export const ebay:AuctionProvider={id:'ebay',name:'eBay',async search(q:AuctionQuery):Promise<AuctionResult>{
 const cat=categories.find(c=>c[0]===q.category); const params=new URLSearchParams({limit:'25',offset:String((q.page-1)*25),sort:({ending:'endingSoonest',new:'newlyListed',low:'price',high:'-price'} as Record<string,string>)[q.sort]||'endingSoonest'});
 if(cat) params.set('category_ids',cat[1]); else if(!q.q && !q.era) params.set('category_ids','1');
 const sport=ebaySportAspect(q.category,q.subcategory||'');
 const child=validSubcategory(q.category,q.subcategory||'');
 if(q.seller){
   if(!/^[a-zA-Z0-9_.-]{1,64}$/.test(q.seller)||(q.sellerCategoryId!==undefined&&!/^\d{1,12}$/.test(q.sellerCategoryId)))throw new Error('Invalid eBay seller settings.');
   params.set('category_ids',q.sellerCategoryId??'1');
 }
 if(sport && cat) params.set('aspect_filter',`categoryId:${cat[1]},Sport:{${sport}}`);
 const keyword=[q.q,cat?.[2],sport?'':child,q.era?`(${Array.from({length:10},(_,i)=>q.era!+i).join(',')})`:''].filter(Boolean).join(' '); if(keyword)params.set('q',keyword);
 const filters=['buyingOptions:{AUCTION}'];
 if(q.seller)filters.push(`sellers:{${q.seller}}`);
 if(q.min||q.max){filters.push(`price:[${q.min}..${q.max}]`,'priceCurrency:USD')}
 if (q.hours) {
   const now = Date.now();
   const start = new Date(now + (q.minHours ?? 0) * 3600000);
   const end = new Date(now + Number(q.hours) * 3600000);
   filters.push(`itemEndDate:[${start.toISOString()}..${end.toISOString()}]`);
 }
 if(q.condition)filters.push(`conditions:{${q.condition}}`);
 if(q.country)filters.push(`itemLocationCountry:${q.country}`);
 if(q.free)filters.push('maxDeliveryCost:0');
 params.set('filter',filters.join(','));
 const res=await browse('item_summary/search?'+params,q.affiliateReference??'collectagain-auctions');
 if(!res.ok)throw new Error(`eBay search failed (${res.status}).`);
 const data=await res.json() as {itemSummaries?:Item[];total?:number;next?:string};
 const items=(data.itemSummaries??[]).flatMap(item=>{
   const auction=toAuction(item,cat?.[0]);
   return auction?[auction]:[];
 });
 return {items:q.era?items.filter(i=>yearMatches(i.title,q.era!)):items,total:data.total||0,hasNext:!!data.next&&q.page<400};
}};
