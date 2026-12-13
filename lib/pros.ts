export const capabilityLabels = {
 buy:'Buys',sell:'Sells',trade:'Trades',consign:'Consigns',appraise:'Appraises',grade:'Grades',
} as const;
export type Capability = keyof typeof capabilityLabels;
export const inquiryLabels = {
 appointment:'Appointment request',general:'General question',buy:'Buy an item',sell:'Sell a collection',trade:'Propose a trade',
 consign:'Ask about consignment',appraise:'Request an appraisal',grade:'Ask about grading',
} as const;
export const reviewLabels = {
 visit:'Visited',buy:'Bought',sell:'Sold',trade:'Traded',consign:'Consigned',appraise:'Appraised',grade:'Graded',
} as const;
export type Intent=keyof typeof inquiryLabels;
export type Experience=keyof typeof reviewLabels;
export type ProItem = {
 id:string; image_path:string|null; back_image_path:string|null;
 details:{name:string;category:string;year?:number;manufacturer?:string;condition?:string;grade?:string;
 description?:string;catalog_id?:string;attributes?:Record<string,unknown>};
};
export type Decision = 'offer'|'photo'|'inspect'|'pass';
export const decisionLabels = {offer:'Include in offer',photo:'Request photos',inspect:'Inspect in person',pass:'Pass'} as const;
export type OfferLine={decision:Decision; cash?:string; note?:string};
export type OfferTerms={lines:Record<string,OfferLine>;cash?:string;credit?:string;trade:string[];trade_cash?:string;note?:string;visit_at?:string;visit_location?:string;inspection_required?:boolean};
export type ProOffer={id:string;sender_id:string;terms:OfferTerms;status:string;chosen?:string|null;created_at:string};
export const marketTitle=(handle:string)=>handle.replace(/[-_]+/g,' ');
