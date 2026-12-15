import Link from 'next/link';
import {notFound} from 'next/navigation';
import {getDirectoryListing,getProCommerce} from '@/lib/directory-server';
import {directoryImage,listingCategories} from '@/lib/directory';
import {dealerConnection,dealerProductUrl} from '@/lib/shopify/dealers';
import {getIndexedProPage} from '@/lib/dealer-inventory';
import {dealerStoreUrl} from '@/lib/pro-commerce';
import {getDealerAuctions} from '@/lib/auctions/dealer';
import DealerAuctionCards from '@/components/dealer-auction-cards';
import styles from '@/components/pros.module.css';

export const dynamic='force-dynamic';

export default async function StorePage({params,searchParams}:{
 params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>;
}){
 const [{slug},search]=await Promise.all([params,searchParams]);
 const listing=await getDirectoryListing(slug);
 if(!listing)notFound();
 const [connection,commerce]=await Promise.all([dealerConnection(listing.id).catch(()=>null),getProCommerce(listing.id)]);
 const seller=commerce.ebay?.seller_username;
 const hasShop=Boolean(connection)||(await getIndexedProPage(listing.id,{limit:1})).nodes.length>0;
 if(!hasShop&&!seller)notFound();
 const tab=seller&&(search.tab==='auctions'||!hasShop)?'auctions':'shop';
 const base=dealerStoreUrl(slug);
 const value=(key:string,limit:number)=>typeof search[key]==='string'?search[key].trim().slice(0,limit):'';
 const term=value('q',100);
 const available=search.available==='1';
 const auctionPage=Math.min(400,Math.max(1,Number.parseInt(value('page',4),10)||1));
 const productQuery=[term?`title:"${term.replace(/["\\]/g,'\\$&')}"`:'',available?'available_for_sale:true':''].filter(Boolean).join(' AND ');
 const [catalog,auctions]=await Promise.all([
   tab==='shop'&&hasShop?getIndexedProPage(listing.id,{after:value('after',1024)||undefined,before:value('before',1024)||undefined,term,available}).catch(()=>null):null,
   tab==='auctions'&&seller&&commerce.ebay?getDealerAuctions(commerce.ebay,slug,auctionPage).catch(()=>null):null,
 ]);
 const shopPage=(direction:'after'|'before',cursor:string)=>{
   const query=new URLSearchParams({[direction]:cursor});
   if(term)query.set('q',term);
   if(available)query.set('available','1');
   return `${base}?${query}`;
 };

 return <main className={styles.page}>
   <Link className={styles.back} href="/marketplace">← Marketplace</Link>
   <header className={styles.storeHeader}>
     <img src={directoryImage(listing)} alt=""/>
     <div><h1>{listing.name}</h1><p>{listingCategories(listing).join(' · ')}</p>
       <Link href={`/pros/${encodeURIComponent(slug)}`}>View Pros profile</Link></div>
   </header>
   <nav className={styles.tabs} aria-label="Store sections">
     {hasShop&&<Link href={base} aria-current={tab==='shop'?'page':undefined}>Shop</Link>}
     {seller&&<Link href={`${base}?tab=auctions`} aria-current={tab==='auctions'?'page':undefined}>Auctions</Link>}
   </nav>
   {tab==='shop'?<section className={styles.panel}>
     <h2>Shop</h2>
     <form className={styles.storeSearch} action={base}>
       <label>Search products<input className={styles.control} name="q" defaultValue={term} maxLength={100}/></label>
       <label><input type="checkbox" name="available" value="1" defaultChecked={available}/> In stock only</label>
       <button className={styles.button}>Search</button>
     </form>
     {!catalog?<p>Inventory is temporarily unavailable.</p>:catalog.nodes.length===0?<p>No products match.</p>:
       <div className={styles.storeGrid}>{catalog.nodes.map(product=><Link className={styles.storeCard} key={product.handle} href={product.href}>
         {product.featuredImage&&<img src={product.featuredImage.url} alt="" loading="lazy"/>}
         <strong>{product.title}</strong>
         <span>{new Intl.NumberFormat('en-US',{style:'currency',currency:product.priceRange.minVariantPrice.currencyCode}).format(Number(product.priceRange.minVariantPrice.amount))}</span>
         {!product.availableForSale&&<small>Sold out</small>}
       </Link>)}</div>}
     {catalog&&<nav className={styles.actions} aria-label="Shop pagination">
       {catalog.pageInfo.hasPreviousPage&&catalog.pageInfo.startCursor&&<Link href={shopPage('before',catalog.pageInfo.startCursor)}>Previous</Link>}
       {catalog.pageInfo.hasNextPage&&catalog.pageInfo.endCursor&&<Link href={shopPage('after',catalog.pageInfo.endCursor)}>Next</Link>}
     </nav>}
   </section>:<section className={styles.panel}>
     <h2>Auctions</h2>
     {!auctions?<p>eBay auctions are temporarily unavailable.</p>:auctions.items.length===0?<p>No active auctions in this category.</p>:
       <DealerAuctionCards items={auctions.items} slug={slug}/>}
     {auctions&&<nav className={styles.actions} aria-label="Auction pagination">
       {auctionPage>1&&<Link href={`${base}?tab=auctions&page=${auctionPage-1}`}>Previous</Link>}
       {auctions.hasNext&&<Link href={`${base}?tab=auctions&page=${auctionPage+1}`}>Next</Link>}
     </nav>}
   </section>}
 </main>;
}
