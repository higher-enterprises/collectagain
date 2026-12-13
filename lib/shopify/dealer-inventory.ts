import 'server-only';
import {categories} from '@/lib/catalog';
import {dealerListingSlugs,dealerProductUrl,getDealer} from './dealers';
import {getProCatalogPage} from './pro-items';
import {dealerStoreUrl} from '@/lib/pro-commerce';
import type {MarketplaceProduct} from './types';

export async function getDealerMarketplaceProducts(signal:AbortSignal):Promise<{products:MarketplaceProduct[];incomplete:boolean}>{
 const groups=await Promise.allSettled((await dealerListingSlugs(signal)).map(async slug=>{
   const dealer=await getDealer(slug,signal);
   if(!dealer)return [];
   const {listing,shop}=dealer;
   const {nodes:products}=await getProCatalogPage(shop,{limit:24,signal});
   return products.map(product=>{
     const yearText=product.yearField?.value??'';
     const year=/^\d{4}$/.test(yearText)?Number(yearText):null;
     const categoryText=(product.categoryField?.value||product.productType||'').toLowerCase();
     const productCategory=categories.find(name=>name.toLowerCase()===categoryText);
     const cardCategory=categoryText==='trading card single'
       ?categories.find(name=>(name==='Sports Cards'||name==='Trading Cards')&&listing.specialties.includes(name))
       :undefined;
     const category=productCategory??cardCategory??'Uncategorized';
     const amount=product.priceRange.minVariantPrice;
     return {
       id:`${slug}:${product.handle}`,handle:product.handle,href:dealerProductUrl(slug,product.handle),
       name:product.title,seller:listing.name,sellerHref:dealerStoreUrl(slug),category,year,decade:year===null?null:Math.floor(year/10)*10,
       price:Number(amount.amount),currency:amount.currencyCode,available:product.availableForSale,
       image:product.featuredImage?.url??null,searchText:[product.title,listing.name,category,year].join(' '),
     };
   });
 }));
 return {products:groups.flatMap(result=>result.status==='fulfilled'?result.value:[]),
   incomplete:groups.some(result=>result.status==='rejected')};
}
