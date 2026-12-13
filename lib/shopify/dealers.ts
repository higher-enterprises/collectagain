import 'server-only';
import {shopifyFetch,type ShopifyConnection} from '@/lib/shopify';
import {dealerBagDb} from './dealer-bag';
import {getDirectoryListing} from '@/lib/directory-server';

export const dealerProductUrl=(slug:string,handle:string)=>
 `/marketplace/dealers/${encodeURIComponent(slug)}/${encodeURIComponent(handle)}`;

export type DealerConnection=ShopifyConnection & {webhookSecret?:string;checkoutHosts?:string[]};
type ConnectionRow={
 domain:string;token:string;private_token:boolean;webhook_secret:string|null;checkout_host:string|null;
};
const fields='domain,token,private_token,webhook_secret,checkout_host';
function fromRow(row:ConnectionRow):DealerConnection{
 return {
   domain:row.domain,token:row.token,privateToken:row.private_token,
   webhookSecret:row.webhook_secret??undefined,checkoutHosts:row.checkout_host?[row.checkout_host]:[],
 };
}

export async function dealerConnection(listingId:string,signal?:AbortSignal){
 const query=dealerBagDb().from('dealer_shopify_connections').select(fields).eq('listing_id',listingId);
 const {data,error}=await (signal?query.abortSignal(signal):query).maybeSingle();
 if(error)throw error;
 return data?fromRow(data):null;
}

export async function dealerConnectionsForDomain(domain:string){
 const {data,error}=await dealerBagDb().from('dealer_shopify_connections').select(`listing_id,${fields}`).eq('domain',domain);
 if(error)throw error;
 return data.map(row=>({listingId:row.listing_id,...fromRow(row)}));
}

export async function dealerListingSlugs(signal?:AbortSignal){
 const db=dealerBagDb();
 const slugs:string[]=[];
 const pageSize=500;
 for(let offset=0;;offset+=pageSize){
   const query=db.from('dealer_shopify_connections').select('directory_listings!inner(slug)').order('listing_id').range(offset,offset+pageSize-1);
   const {data,error}=await (signal?query.abortSignal(signal):query);
   if(error)throw error;
   slugs.push(...data.flatMap(row=>{
     const listing=row.directory_listings as unknown as {slug:string}|null;
     return listing?[listing.slug]:[];
   }));
   if(data.length<pageSize)return slugs;
 }
}

export async function getDealer(slug:string,signal?:AbortSignal){
 const listing=await getDirectoryListing(slug,false,signal);
 if(!listing)return null;
 const shop=await dealerConnection(listing.id,signal);
 return shop?{listing,shop}:null;
}

export async function dealerCheckoutUrl(shop:DealerConnection,cartId:string,buyerIp?:string){
 const {cart}=await shopifyFetch<{cart:{checkoutUrl:string;totalQuantity:number}|null}>(
   'query DealerCheckout($id:ID!) { cart(id:$id) { checkoutUrl totalQuantity } }',{id:cartId},shop,buyerIp);
 if(!cart?.totalQuantity)return null;
 const url=new URL(cart.checkoutUrl);
 if(url.protocol!=='https:'||url.username||url.password||url.port||
    ![shop.domain,...(shop.checkoutHosts??[])].includes(url.hostname))throw new Error('Dealer checkout host is not configured.');
 return url.toString();
}
