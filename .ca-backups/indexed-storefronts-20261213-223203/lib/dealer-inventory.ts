import 'server-only';
import {dealerBagDb} from '@/lib/shopify/dealer-bag';
import type {MarketplaceProduct} from '@/lib/shopify/types';
export async function getIndexedDealerInventory():Promise<MarketplaceProduct[]> {
 const db=dealerBagDb(), products:MarketplaceProduct[]=[];
 for(let offset=0;;offset+=500){
 const {data,error}=await db.from('ca_dealer_inventory').select('id,snapshot,source_available,for_sale,tradeable,purchase_url,directory_listings!inner(name,slug)').eq('published',true).eq('directory_listings.published',true).eq('directory_listings.is_demo',false).order('id').range(offset,offset+499);
 if(error)throw error;
 for(const r of data){const p=r.snapshot,d=r.directory_listings as unknown as {name:string;slug:string};const v=p.variants?.nodes?.[0];const year=Number(p.classification?.Year||p.yearField?.value)||null;
 products.push({id:r.id,handle:r.id,href:'/marketplace/inventory/'+r.id,name:p.title,seller:d.name,sellerHref:'/pros/'+encodeURIComponent(d.slug),category:p.category||p.categoryField?.value||'Uncategorized',year,decade:year?Math.floor(year/10)*10:null,price:Number(v?.price?.amount||0),currency:v?.price?.currencyCode||'USD',image:p.images?.nodes?.[0]?.url||null,available:r.source_available&&(r.for_sale||r.tradeable),searchText:[p.title,p.description,d.name,JSON.stringify(p.classification||{})].join(' ').toLowerCase()});}
 if(data.length<500)break;
 }return products;
}
export async function getIndexedItem(id:string){if(!/^[0-9a-f-]{36}$/i.test(id))return null;const {data,error}=await dealerBagDb().from('ca_dealer_inventory').select('*,directory_listings!inner(name,slug)').eq('id',id).eq('published',true).eq('directory_listings.published',true).eq('directory_listings.is_demo',false).maybeSingle();if(error)throw error;return data;}
