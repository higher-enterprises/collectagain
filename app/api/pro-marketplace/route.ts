import {dealerConnection,dealerProductUrl} from '@/lib/shopify/dealers';
import {NextResponse} from 'next/server';
import {getDirectoryListing} from '@/lib/directory-server';
import {getIndexedProPage} from '@/lib/dealer-inventory';

export async function GET(request:Request){
 const slug=new URL(request.url).searchParams.get('slug');
 if(!slug||slug.length>255)return NextResponse.json({products:[]},{status:400});
 try{
   const listing=await getDirectoryListing(slug);
   if(!listing)return NextResponse.json({products:[]},{status:404});
   const {nodes:products}=await getIndexedProPage(listing.id,{limit:12});
   return NextResponse.json({products});
 }catch{
   return NextResponse.json({products:[]},{status:503});
 }
}
