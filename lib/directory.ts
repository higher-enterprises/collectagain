import type {Capability} from './pros';
import {categories as marketplaceCategories,type MarketplaceCategory} from './catalog';
import sourceEvidence from './pro-category-evidence.json';

export const marketplaceProCategories = {
 'Toys & Figures':'Toy & Figure Shops',
 'Sports Cards':'Sports Card Shops',
 'Trading Cards':'Trading Card Shops',
 'Comics':'Comic Book Shops',
 'Coins & Currency':'Coin Dealers',
 'Stamps':'Stamp Dealers',
 'Sports Memorabilia':'Sports Memorabilia Dealers',
 'Antiques & Vintage':'Antique Dealers',
 'Video Games':'Video Game Shops',
 'Vinyl & Music':'Record Shops',
 'Movies & TV':'Film & TV Memorabilia Dealers',
 'Books & Magazines':'Rare Book & Magazine Dealers',
 'Art':'Art Dealers',
 'Sneakers':'Sneaker Shops',
 'Other Collectibles':'Collectibles Shops',
} satisfies Record<MarketplaceCategory,string>;

export const groups = [
 {name:'Shop, Sell, & Trade',items:[
   ...marketplaceCategories.map(category=>marketplaceProCategories[category as MarketplaceCategory]),
   'Card Shops','Flea Markets','Museums','Antique Malls',
 ]},
 {name:'Professional Services',items:['Grading Services','Authentication','Appraisers','Restoration','Consignment','Auction Houses','Dealers']},
 {name:'Industry & Community',items:['Manufacturers','Publishers','Distributors','Collector Clubs','Associations']}
];

const legacyCategories: Record<string,string> = {
 'Comic Book Stores':'Comic Book Shops',
 'Toy Stores':'Toy & Figure Shops',
 'Antique Stores':'Antique Dealers',
 'Record Stores':'Record Shops',
 'Collectibles Stores':'Collectibles Shops',
};
const combinedDealers = 'Coin & Stamp Dealers';
const sourceCategory: Readonly<Record<string,string>> = sourceEvidence;
const coin = /\b(?:coins?|numismatics?|bullion|currency|mint)\b/i;
const stamp = /\b(?:stamps?|philately|philatelic|postal history)\b/i;

export const legacyCategoryFilter = (category:string) => legacyCategories[category] ?? category;
export const isLegacyCombinedCategory = (category:string) => category === combinedDealers;

export function listingCategories(listing:Listing): string[] {
 const category = legacyCategoryFilter(listing.category);
 const evidence = [listing.name,...listing.specialties].join(' ');
 const sourced = sourceCategory[listing.slug];
 if(category === 'Sports Card Shops' && listing.specialties.some(value => value.trim().toLowerCase() === 'sports memorabilia'))
   return [category,'Sports Memorabilia Dealers'];
 if(category === combinedDealers){
   const matched = [
     ...(coin.test(evidence)||sourced==='Coin Dealers'?['Coin Dealers']:[]),
     ...(stamp.test(evidence)||sourced==='Stamp Dealers'?['Stamp Dealers']:[]),
   ];
   return matched.length ? matched : ['Dealers'];
 }
 if(category === 'Card Shops'){
   const matched = [
     ...(/\b(?:sports?|baseball|basketball|football|hockey)\s*cards?\b/i.test(evidence)||/\bsportscards\b/i.test(evidence)?['Sports Card Shops']:[]),
     ...(/\b(?:tcg|trading card games?|pok[eé]mon|magic the gathering|yu-gi-oh)\b/i.test(evidence)?['Trading Card Shops']:[]),
   ];
   return matched.length ? matched : ['Card Shops'];
 }
 if(category === 'Dealers' && (sourced==='Rare Book & Magazine Dealers'||/\b(?:rare books?|antiquarian books?|booksellers?)\b/i.test(evidence)))
   return ['Rare Book & Magazine Dealers'];
 return [category];
}

export function listingCategoryKeywords(listing:Listing) {
 const labels=listingCategories(listing);
 const marketplace=Object.entries(marketplaceProCategories)
   .filter(([,label])=>labels.includes(label)).map(([category])=>category);
 return [...labels,...marketplace];
}

export function listingMatchesCategory(listing:Listing,category:string,labels=listingCategories(listing)) {
 if(!category)return true;
 if(category===combinedDealers)return listing.category===combinedDealers||labels.some(label=>label==='Coin Dealers'||label==='Stamp Dealers');
 if(category==='Card Shops')return labels.some(label=>label==='Card Shops'||label==='Sports Card Shops'||label==='Trading Card Shops');
 return labels.includes(category);
}

export const slugify=(s:string)=>s.toLowerCase().replace(/ & /g,'-').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
export const searchUrl=(category:string)=>'/pros/search?category='+encodeURIComponent(category);
export const locationTypeLabels = {
 storefront:'Storefront',home_based:'Home-Based Dealer',online_only:'Online Only',
} as const;
export type LocationType=keyof typeof locationTypeLabels;
export type Listing={header_image_url?:string|null;logo_url?:string|null;location_type?:LocationType|null;visit_mode?:'posted_hours'|'appointment_only'|null;
 public_hours?:string;pro_public_ready?:boolean;appointment_booking_enabled?:boolean;capabilities?:Capability[];business_policies?:string;buying_now?:string;buying_updated_at?:string|null;marketplace_handles?:string[];directory_locations?:DirectoryLocation[];directory_photos?:DirectoryPhoto[];phone?:string|null;postal_code?:string|null;
  id: string;slug:string;name:string;category:string;city:string;region:string;description:string;image_url:string;specialties:string[];services:string[];latitude:number|null;longitude:number|null;website_url:string|null;email:string|null;featured:boolean;is_demo:boolean;online_only:boolean};

export type DirectoryLocation={id?:string;address:string|null;city:string|null;region:string|null;postal_code:string|null;hours:Record<string,unknown>};
export type DirectoryPhoto={url:string;position:number};
export const physicalCategories=groups.flatMap(g=>g.items);
export const directoryStorageCategories=[...physicalCategories,...Object.keys(legacyCategories),combinedDealers];
export const directoryImage=(l:Listing)=>{
 const photo=l.directory_photos?.slice().sort((a,b)=>a.position-b.position).find(p=>p.url&&!p.url.startsWith('/images/directory/'))?.url;
 if(photo)return photo;
 if(l.image_url&&!l.image_url.startsWith('/images/directory/'))return l.image_url;
 const c=l.category.toLowerCase();
 const key=/comic|publish/.test(c)?'comic':/card/.test(c)?'cards':/coin|stamp/.test(c)?'coin':/toy/.test(c)?'toy':/record/.test(c)?'record':/museum|antique/.test(c)?'heritage':/grading|authentication|apprais/.test(c)?'grading':/auction|consignment/.test(c)?'auction':/club|association/.test(c)?'club':/dealer/.test(c)?'dealer':'store';
 return `/images/directory/placeholder-${key}.svg`;
};
