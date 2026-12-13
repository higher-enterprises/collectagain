import { shopifyFetch,type ShopifyConnection } from '../shopify';
import { categories } from '../catalog';
import type { MarketplaceProduct } from './types';

export type Variant = { id: string; title: string; availableForSale: boolean; price: {amount:string;currencyCode:string}; quantityAvailable?: number | null };
export type Detail = { id:string; handle:string; title:string; description:string; vendor:string; productType:string; availableForSale:boolean; images:{nodes:{url:string;altText:string|null}[]}; variants:{nodes:Variant[]}; metadata:Record<string,string>; category:string };
const keys = ['category','subcategory','year','decade','era','brand','manufacturer','franchise','series','set','edition','item_type','condition','sport','player','team','card_number','character','artist','author','mint','developer','publisher','model','grading_company','grade','certification_number','serial_number','print_run','country_of_origin','release_date','is_autographed','event','album','issue','product_line'];
const query = `query Detail($handle:String!, $identifiers:[HasMetafieldsIdentifier!]!) {
 product(handle:$handle) { id handle title description vendor productType availableForSale
 images(first:30) { nodes { url altText } }
 variants(first:100) { nodes { id title availableForSale price { amount currencyCode } } }
 metafields(identifiers:$identifiers) { key value }
 }
}`;
export async function getDetail(handle:string,connection?:ShopifyConnection):Promise<Detail|null> {
    // Split identifiers to keep each Storefront request within its metafield limit.
    const groups = [keys.slice(0,20),keys.slice(20)];
    type Raw = Omit<Detail,'metadata'|'category'> & {metafields:({key:string;value:string}|null)[]};
    const results = await Promise.all(groups.map(group => shopifyFetch<{product:Raw|null}>(query,{handle,identifiers:group.map(key=>({namespace:'collectible',key}))},connection)));
    const product = results[0].product;
    if (!product) return null;
    const metadata = Object.fromEntries(results.flatMap(r=>r.product?.metafields.flatMap(m=>m?[[m.key,m.value]]:[]) ?? []));
    const category = categories.find(c=>c.toLowerCase() === (metadata.category || product.productType).trim().toLowerCase()) ?? 'Uncategorized';
    return {...product,metadata,category};
}
export async function getRelated(handle:string, productId:string):Promise<MarketplaceProduct[]> {
    const data = await shopifyFetch<{productRecommendations: {id:string;handle:string;title:string;availableForSale:boolean;featuredImage:{url:string}|null;priceRange:{minVariantPrice:{amount:string;currencyCode:string}}}[]|null}>(`query Related($id:ID!) { productRecommendations(productId:$id) { id handle title availableForSale featuredImage { url } priceRange { minVariantPrice { amount currencyCode } } } }`,{id:productId});
    return (data.productRecommendations ?? []).filter(p=>p.handle!==handle).map(p=>({id:p.id,handle:p.handle,name:p.title,available:p.availableForSale,image:p.featuredImage?.url??null,price:Number(p.priceRange.minVariantPrice.amount),currency:p.priceRange.minVariantPrice.currencyCode,category:'',year:null,decade:null,searchText:''}));
}
