import {shopifyFetch,type ShopifyConnection} from '@/lib/shopify';
export type ProProduct={handle:string;title:string;featuredImage:{url:string}|null;availableForSale:boolean;priceRange:{minVariantPrice:{amount:string;currencyCode:string}}; categoryField:{value:string}|null;yearField:{value:string}|null;productType:string;catalogIdField?:{value:string}|null;href?:string};

const proProductFields=`handle title featuredImage{url} availableForSale productType priceRange{minVariantPrice{amount currencyCode}} categoryField:metafield(namespace:"collectible",key:"category"){value} yearField:metafield(namespace:"collectible",key:"year"){value}`;

type CatalogPage={nodes:ProProduct[];pageInfo:{hasNextPage:boolean;hasPreviousPage:boolean;startCursor:string|null;endCursor:string|null}};
export async function getProCatalogPage(connection:ShopifyConnection,{limit=24,after,before,query,includeCatalogId=false,signal}:{
 limit?:number;after?:string;before?:string;query?:string;includeCatalogId?:boolean;signal?:AbortSignal;
}={}):Promise<CatalogPage>{
 const {products}=await shopifyFetch<{products:CatalogPage}>(
   `query ProCatalog($first:Int,$last:Int,$after:String,$before:String,$query:String) {
     products(first:$first,last:$last,after:$after,before:$before,query:$query,sortKey:CREATED_AT,reverse:true) {
       nodes { ${proProductFields} ${includeCatalogId?'catalogIdField:metafield(namespace:"collectible",key:"catalog_id"){value}':''} } pageInfo { hasNextPage hasPreviousPage startCursor endCursor }
     }
   }`,{first:before?null:limit,last:before?limit:null,after:before?null:after??null,before:before??null,query:query??null},connection,undefined,signal);
 return products;
}
export async function getProCatalog(connection:ShopifyConnection,limit=12):Promise<ProProduct[]>{
 return (await getProCatalogPage(connection,{limit})).nodes;
}

export async function getProProducts(handles:string[],connection?:ShopifyConnection):Promise<ProProduct[]>{
 const selected=[...new Set(handles)].filter(h=>/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,254}$/.test(h)).slice(0,20);
 if(!selected.length)return [];
 const variables=Object.fromEntries(selected.map((handle,i)=>[`h${i}`,handle]));
 const args=selected.map((_,i)=>`$h${i}:String!`).join(',');
 const fields=selected.map((_,i)=>`p${i}:product(handle:$h${i}){${proProductFields}}`).join('\n');
 const results=await shopifyFetch<Record<string,ProProduct|null>>(`query ProProducts(${args}){${fields}}`,variables,connection);
 return Object.values(results).filter((product):product is ProProduct=>Boolean(product));
}
