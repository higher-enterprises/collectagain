export type Auction = { providerId:string; providerName:string; id:string; title:string; image?:string; bid?:string; currency?:string; bidCount?:number; condition?:string; endsAt?:string; location?:string; url:string; category:string };
export type AuctionQuery = { q:string; category:string; subcategory?:string; min:string; max:string; hours:string; condition:string; country:string; free:boolean; sort:string; page:number };
export type AuctionResult = { items:Auction[]; total:number; hasNext:boolean };
export interface AuctionProvider { id:string; name:string; search(query:AuctionQuery):Promise<AuctionResult> }
