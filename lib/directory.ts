export const groups = [
 {name:'Shop & Discover',items:['Card Shops','Comic Book Stores','Toy Stores','Antique Stores','Record Stores','Coin & Stamp Dealers','Online Retailers']},
 {name:'Professional Services',items:['Grading Services','Authentication','Appraisers','Restoration','Consignment','Auction Houses','Dealers']},
 {name:'Events & Experiences',items:['Card Shows','Conventions','Trade Nights','Estate Sales','Flea Markets','Museums']},
 {name:'Industry & Community',items:['Manufacturers','Publishers','Distributors','Collector Clubs','Associations']}
];
export const slugify=(s:string)=>s.toLowerCase().replace(/ & /g,'-').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
export const searchUrl=(category:string)=>'/directory/search?category='+encodeURIComponent(category);
export type Listing={
  id: string;slug:string;name:string;category:string;city:string;region:string;description:string;image_url:string;specialties:string[];services:string[];latitude:number|null;longitude:number|null;website_url:string|null;email:string|null;featured:boolean;is_demo:boolean;online_only:boolean};
