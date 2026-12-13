import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {directoryStorageCategories,type Listing} from './directory';
function directoryClient() {
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key) throw new Error('Supabase is not configured');
 return createClient(url,key,{global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})},auth:{persistSession:false,autoRefreshToken:false}});
}
const directoryFields='*,directory_locations(*),directory_photos(url,position)';
export async function getDirectoryListing(slug:string, forClaim=false, signal?:AbortSignal):Promise<Listing|null> {
 const query=directoryClient().from('directory_listings').select(directoryFields)
   .eq('slug',slug).eq('published',true).eq('is_demo',false);
 const listingQuery=forClaim?query:query.eq('pro_public_ready',true).in('category',directoryStorageCategories);
 const {data,error}=await (signal?listingQuery.abortSignal(signal):listingQuery).maybeSingle();
 if(error) throw new Error(error.message);
 return data as Listing|null;
}
export async function getDirectory():Promise<Listing[]> {
 const db=directoryClient();
 const rows:Listing[]=[];
 for(let offset=0;;offset+=500){
 const {data,error}=await db.from('directory_listings').select(directoryFields).eq('published',true).eq('is_demo',false).eq('pro_public_ready',true).in('category',directoryStorageCategories).order('featured',{ascending:false}).order('name').order('id').range(offset,offset+499);
 if(error) throw new Error(error.message);
 rows.push(...data as Listing[]);if(data.length<500)break;
 }
 return rows;
}

export async function getDirectoryEvents(listingId:string) {
 const {data,error}=await directoryClient().from('directory_events').select('id,title,description,starts_at')
   .eq('listing_id',listingId).eq('published',true).gte('starts_at',new Date().toISOString())
   .order('starts_at').limit(15);
 if(error) throw new Error(error.message);
 return data;
}

export async function getProCommerce(listingId:string) {
 const db=directoryClient();
 const [ebay,entries]=await Promise.all([
   db.from('pro_ebay_settings').select('seller_username,category_id,store_url').eq('listing_id',listingId).maybeSingle(),
   db.from('pro_exchange_entries').select('id,listing_id,kind,intent,title,details,quantity,active,catalog_id')
     .eq('listing_id',listingId).order('created_at',{ascending:false}).order('id').limit(100),
 ]);
 return {
   ebay:ebay.data as import('./pro-commerce').ProEbaySettings|null,
   entries:(entries.data??[]) as import('./pro-commerce').ExchangeEntry[],
 };
}

export async function getAuctionStoreLinks(sellers:string[]){
 const names=[...new Set(sellers.map(seller=>seller.toLowerCase()).filter(seller=>/^[a-z0-9_.-]{1,64}$/.test(seller)))];
 const links=new Map<string,{slug:string;name:string}>();
 if(!names.length)return links;
 const {data}=await directoryClient().from('pro_ebay_settings')
   .select('seller_username,directory_listings!inner(slug,name)').in('seller_username',names);
 const ambiguous=new Set<string>();
 for(const row of data??[]){
   const seller=row.seller_username;
   const listing=row.directory_listings as unknown as {slug:string;name:string}|null;
   if(!seller||!listing)continue;
   if(links.has(seller))ambiguous.add(seller);
   links.set(seller,listing);
 }
 for(const seller of ambiguous)links.delete(seller);
 return links;
}
