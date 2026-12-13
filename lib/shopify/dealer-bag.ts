import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {shopifyFetch} from '@/lib/shopify';
import type {DealerConnection} from './dealers';

export const dealerBagCookie='ca_dealer_bag';
export const dealerReferenceAttribute='collect_again_cart_reference';
export const uuidPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export type DealerCartRow={
 id:string;bag_id:string;listing_id:string;shop_domain:string;shopify_cart_id:string|null;
 status:'active'|'checkout'|'ordered'|'unavailable';mutation_key:string|null;
 order_id:string|null;order_payment_status:string|null;
 directory_listings?:{name:string;slug:string};
};
export type DealerCart={
 id:string;totalQuantity:number;
 cost:{subtotalAmount:{amount:string;currencyCode:string}};
 lines:{nodes:{id:string;quantity:number;merchandise:{title:string;product:{title:string};image:{url:string}|null};
 cost:{totalAmount:{amount:string;currencyCode:string}}}[]};
};
const fields=`id totalQuantity cost { subtotalAmount { amount currencyCode } }
 lines(first:100) { nodes { id quantity merchandise { ... on ProductVariant {
 title product { title } image { url } } } cost { totalAmount { amount currencyCode } } } }`;

export function dealerBagDb(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error('Dealer bag storage is not configured.');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function readDealerCart(shop:DealerConnection,id:string,buyerIp?:string){
 const {cart}=await shopifyFetch<{cart:DealerCart|null}>(`query DealerCart($id:ID!) { cart(id:$id) { ${fields} } }`,{id},shop,buyerIp);
 return cart;
}
export async function changeDealerCart(
 shop:DealerConnection,action:'create'|'add'|'update'|'remove',args:Record<string,unknown>,buyerIp?:string,
){
 const specs={
   create:['cartCreate','$input:CartInput!','input:$input'],
   add:['cartLinesAdd','$id:ID!,$lines:[CartLineInput!]!','cartId:$id,lines:$lines'],
   update:['cartLinesUpdate','$id:ID!,$lines:[CartLineUpdateInput!]!','cartId:$id,lines:$lines'],
   remove:['cartLinesRemove','$id:ID!,$lineIds:[ID!]!','cartId:$id,lineIds:$lineIds'],
 };
 const [operation,params,inputs]=specs[action];
 const result=await shopifyFetch<Record<string,{cart:DealerCart|null;userErrors:{message:string}[]}>>(
   `mutation DealerChange(${params}) { ${operation}(${inputs}) { cart { ${fields} } userErrors { message } } }`,args,shop,buyerIp);
 return result[operation];
}
