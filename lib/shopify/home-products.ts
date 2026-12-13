import 'server-only';
import { shopifyFetch } from '../shopify';
import type { MarketplaceProduct } from './types';

const query = `query HomeShopProducts {
  products(first: 12) {
    nodes { id handle title availableForSale featuredImage { url }
      priceRange { minVariantPrice { amount currencyCode } }
    }
  }
}`;
type Node = { id:string; handle:string; title:string; availableForSale:boolean; featuredImage:{url:string}|null; priceRange:{minVariantPrice:{amount:string;currencyCode:string}} };
export async function getHomeShopProducts(): Promise<MarketplaceProduct[]> {
  const data = await shopifyFetch<{products:{nodes:Node[]}}>(query, {}, undefined, undefined, AbortSignal.timeout(12000));
  console.info("[Home Shopify feed] Products returned:", data.products.nodes.length, "available:", data.products.nodes.filter(p=>p.availableForSale).length);
  return data.products.nodes.map(p=>({
    id:p.id, handle:p.handle, name:p.title, available:p.availableForSale,
    category:'Uncategorized', year:null, decade:null, searchText:p.title.toLowerCase(),
    image:p.featuredImage?.url ?? null, price:Number(p.priceRange.minVariantPrice.amount),
    currency:p.priceRange.minVariantPrice.currencyCode,
  }));
}
