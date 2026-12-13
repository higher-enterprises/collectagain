export type Auction = { providerId:string; providerName:string; seller?:string; id:string; title:string; image?:string; bid?:string; currency?:string; bidCount?:number; condition?:string; endsAt?:string; location?:string; url:string; category:string };
export type AuctionQuery = { q:string; era?:number; category:string; subcategory?:string; min:string; max:string; hours: string; minHours?: number; condition:string; country:string; free:boolean; sort:string; page:number; seller?:string; sellerCategoryId?:string; affiliateReference?:string };
export type AuctionResult = { items:Auction[]; total:number; hasNext:boolean };
export interface AuctionProvider { id:string; name:string; search(query:AuctionQuery):Promise<AuctionResult> }
