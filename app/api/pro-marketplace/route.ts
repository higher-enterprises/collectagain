import {dealerConnection,dealerProductUrl} from '@/lib/shopify/dealers';
import {NextResponse} from 'next/server';
import {getDirectoryListing} from '@/lib/directory-server';
import {getProCatalog,getProProducts} from '@/lib/shopify/pro-items';

export async function GET(request:Request){
 const slug=new URL(request.url).searchParams.get('slug');
 if(!slug||slug.length>255)return NextResponse.json({products:[]},{status:400});
 try{
   const listing=await getDirectoryListing(slug);
   if(!listing)return NextResponse.json({products:[]},{status:404});
   const connection=await dealerConnection(listing.id);
   const products=(await (connection?getProCatalog(connection):getProProducts(listing.marketplace_handles??[]))).map(product=>({
     ...product,href:connection?dealerProductUrl(listing.slug,product.handle):`/marketplace/${product.handle}`,
   }));
   return NextResponse.json({products});
 }catch{
   return NextResponse.json({products:[]},{status:503});
 }
}
