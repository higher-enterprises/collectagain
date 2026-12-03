import { categories } from './categories';
import type { AuctionProvider, AuctionQuery, AuctionResult, Auction } from './types';
let token: {value:string; expires:number}|undefined;
let pending:Promise<string>|undefined;
async function accessToken():Promise<string>{
 if(token && token.expires>Date.now()+60000) return token.value;
 if(pending) return pending;
 pending=(async()=>{
 const id=process.env.EBAY_CLIENT_ID, secret=process.env.EBAY_CLIENT_SECRET;
 if(!id||!secret||!process.env.EBAY_AFFILIATE_CAMPAIGN_ID) throw new Error('Auction credentials are not configured.');
 const res=await fetch('https://api.ebay.com/identity/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(`${id}:${secret}`).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'client_credentials',scope:'https://api.ebay.com/oauth/api_scope'}),cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!res.ok) throw new Error(`eBay authentication failed (${res.status}).`);
 const data=await res.json(); if(typeof data.access_token!=='string') throw new Error('Invalid eBay token response.');
 token={value:data.access_token,expires:Date.now()+Number(data.expires_in)*1000}; return token.value;
 })(); try{return await pending}finally{pending=undefined}
}
type Item={itemId:string;title:string;image?:{imageUrl:string};currentBidPrice?:{value:string;currency:string};bidCount?:number;condition?:string;itemEndDate?:string;itemLocation?:{city?:string;stateOrProvince?:string;country?:string};itemAffiliateWebUrl?:string;buyingOptions?:string[];categories?:{categoryId:string}[]};
function safeUrl(value?:string){try{const u=new URL(value||'');return u.protocol==='https:'&&(u.hostname==='ebay.com'||u.hostname.endsWith('.ebay.com'))?u.href:undefined}catch{return undefined}}
export const ebay:AuctionProvider={id:'ebay',name:'eBay',async search(q:AuctionQuery):Promise<AuctionResult>{
 const cat=categories.find(c=>c[0]===q.category); const params=new URLSearchParams({limit:'25',offset:String((q.page-1)*25),sort:({ending:'endingSoonest',new:'newlyListed',low:'price',high:'-price'} as Record<string,string>)[q.sort]||'endingSoonest'});
 if(cat) params.set('category_ids',cat[1]); else if(!q.q) params.set('category_ids','1');
 const keyword=[q.q,cat?.[2]].filter(Boolean).join(' '); if(keyword)params.set('q',keyword);
 const filters=['buyingOptions:{AUCTION}'];
 if(q.min||q.max){filters.push(`price:[${q.min}..${q.max}]`,'priceCurrency:USD')}
 if(q.hours)filters.push(`itemEndDate:[${new Date().toISOString()}..${new Date(Date.now()+Number(q.hours)*3600000).toISOString()}]`);
 if(q.condition)filters.push(`conditions:{${q.condition}}`);
 if(q.country)filters.push(`itemLocationCountry:${q.country}`);
 if(q.free)filters.push('maxDeliveryCost:0');
 params.set('filter',filters.join(','));
 const res=await fetch('https://api.ebay.com/buy/browse/v1/item_summary/search?'+params,{headers:{Authorization:'Bearer '+await accessToken(),'X-EBAY-C-MARKETPLACE-ID':'EBAY_US','X-EBAY-C-ENDUSERCTX':`affiliateCampaignId=${encodeURIComponent(process.env.EBAY_AFFILIATE_CAMPAIGN_ID||'')},affiliateReferenceId=collectagain-auctions`},cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw new Error(`eBay search failed (${res.status}).`);
 const data=await res.json() as {itemSummaries?:Item[];total?:number;next?:string};
 const items:Auction[]=(data.itemSummaries||[]).flatMap(i=>{const url=safeUrl(i.itemAffiliateWebUrl); if(!url||!i.buyingOptions?.includes('AUCTION'))return []; return [{providerId:'ebay',providerName:'eBay',id:i.itemId,title:i.title,image:i.image?.imageUrl,bid:i.currentBidPrice?.value,currency:i.currentBidPrice?.currency,bidCount:i.bidCount,condition:i.condition,endsAt:i.itemEndDate,location:[i.itemLocation?.city,i.itemLocation?.stateOrProvince,i.itemLocation?.country].filter(Boolean).join(', '),url,category:cat?.[0]||categories.find(c=>i.categories?.some(x=>x.categoryId===c[1]))?.[0]||'Collectibles'}]});
 return {items,total:data.total||0,hasNext:!!data.next&&q.page<400};
}};
