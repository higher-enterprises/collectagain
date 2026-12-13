export type ExchangeEntry={
 id:string;listing_id:string;kind:'want'|'mat';intent:'buy'|'trade'|'either';
 title:string;details:string;quantity:number;active:boolean;catalog_id?:string|null;
};
export type ProEbaySettings={seller_username:string|null;category_id:string;store_url:string|null};
export const exchangeIntent={buy:'Buy',trade:'Trade',either:'Buy or trade'} as const;
export const dealerStoreUrl=(slug:string)=>`/marketplace/stores/${encodeURIComponent(slug)}`;
export const dealerAuctionsUrl=(slug:string)=>dealerStoreUrl(slug)+'?tab=auctions';
export const dealerAuctionUrl=(slug:string,id:string)=>dealerStoreUrl(slug)+'/auctions/'+encodeURIComponent(id);
