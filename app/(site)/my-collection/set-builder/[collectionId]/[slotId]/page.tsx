'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useEffect,useState} from 'react';
import {Images} from 'lucide-react';
import {getSupabase} from '@/lib/supabase';
import {addDealerOffers,allSetMatchSources,fetchDealerOffers,formatSetPrice} from '@/lib/set-match-search';
import s from '@/components/set-builder.module.css';

type Offer={kind:'sale'|'auction';href:string;amount:number|string|null;currency:string|null;seller?:string};
type Dealer={slug:string;name:string;entry:string};
type Match={
 label:string;copies:number;image_url:string|null;collectors:number;trades:number;sales:number;auctions:number;
 offers:Offer[];dealer_trades:Dealer[];catalog_options:{name:string}[];
};
type Collector={
 username:string;copies:number;set_slots:number;needed_slots:number;trade_copies:number;sale_copies:number;
 trade_catalog_id:string|null;suggested_give:string|null;suggested_receive:string|null;
};
const validId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default function SetCardDetail(){
 const {collectionId,slotId}=useParams<{collectionId:string;slotId:string}>();
 const [result,setResult]=useState<{card:Match|null;collectors:Collector[];error?:string}|null>(null);
 const [imageFailed,setImageFailed]=useState(false);
 useEffect(()=>{
   let active=true;
   setResult(null);
   setImageFailed(false);
   if(!validId.test(collectionId)||!validId.test(slotId)){
     setResult({card:null,collectors:[]});return;
   }
   const db=getSupabase();
   const args={p_collection:collectionId,p_slot:slotId};
   void Promise.all([
     db.rpc('ca_find_set_matches',{...args,p_sources:allSetMatchSources}).maybeSingle<Match>(),
     db.rpc('ca_set_card_collectors',args),
   ]).then(async ([matches,people])=>{
     let card=matches.data;
     let error=matches.error||people.error?'Match information could not be loaded.':undefined;
     if(active&&card){
       try{
         const {offers,incomplete}=await fetchDealerOffers(collectionId,slotId);
         if(offers[slotId])card=addDealerOffers(card,offers[slotId]);
         if(incomplete)error='Some dealer inventory could not be checked.';
       }catch{
         error='Dealer inventory could not be loaded.';
       }
     }
     if(active)setResult({card,collectors:people.data??[],error});
   });
   return()=>{active=false;};
 },[collectionId,slotId]);

 useEffect(()=>{
   if(result?.card){
     const id=window.location.hash.slice(1);
     if(allSetMatchSources.some(source=>source===id))document.getElementById(id)?.scrollIntoView();
   }
 },[result]);
 const card=result?.card;
 const forSale=card?.offers.filter(offer=>offer.kind==='sale')??[];
 const auctions=card?.offers.filter(offer=>offer.kind==='auction')??[];

 return <main className={`${s.page} ${s.builderPage}`}>
   <div><Link href={'/my-collection/set-builder?collection='+encodeURIComponent(collectionId)}>← Set Builder</Link></div>
   {!result?<p role="status">Loading card matches…</p>:!card?<p role="status">{result.error??'This checklist card is unavailable.'}</p>:<>
     <div className={s.cardDetailLayout}>
       <section className={s.card}>
         <figure className={s.detailVisual}>
           {card.image_url&&!imageFailed?<><img src={card.image_url} alt="" onError={()=>setImageFailed(true)}/><figcaption>Catalog image</figcaption></>:
             <div className={s.cardPlaceholder}><Images size={34} aria-hidden="true"/> No image available</div>}
         </figure>
         <h1>{card.label}</h1>
         <p><strong>{card.copies?`${card.copies} owned`:'Missing'}</strong></p>
         <div className={s.matchCounts}>
           <a href="#collections">{card.collectors} collectors</a><a href="#trademats">{card.trades} for trade</a>
           <a href="#marketplace">{card.sales} for sale</a><a href="#auctions">{card.auctions} auctions</a>
         </div>
       </section>
       <div className={s.detailSections}>
         {result.error&&<p role="alert">{result.error}</p>}
         <section id="collections" className={s.card}>
           <h2>Collectors with this card</h2>
           {!result.collectors.length&&<p>No public collector matches.</p>}
           {result.collectors.map(collector=>{
             const trade=new URLSearchParams();
             if(collector.trade_catalog_id)trade.set('catalog',collector.trade_catalog_id);
             if(collector.suggested_give&&collector.suggested_receive){
               trade.set('give',collector.suggested_give);trade.set('receive',collector.suggested_receive);
             }
             return <div className={s.matchRow} key={collector.username}>
               <div>
                 <Link href={'/collectors/'+encodeURIComponent(collector.username)}>@{collector.username}</Link>
                 <p>{collector.set_slots} in this set · {collector.needed_slots} you need · {collector.copies} of this card</p>
                 <p>{collector.trade_copies} open to trade · {collector.sale_copies} marked for sale</p>
               </div>
               {collector.trade_catalog_id&&<Link href={'/tradespace?'+trade}>
                 {collector.suggested_give?'Review possible trade':'Find trade options'}
               </Link>}
             </div>;
           })}
         </section>
         <section id="trademats" className={s.card}>
           <h2>Available to trade</h2>
           {result.collectors.filter(collector=>collector.trade_copies>0).map(collector=><div className={s.matchRow} key={collector.username}>
             <Link href={'/collectors/'+encodeURIComponent(collector.username)}>@{collector.username}</Link>
             <span>{collector.trade_copies} trade {collector.trade_copies===1?'copy':'copies'}</span>
           </div>)}
           {!card.dealer_trades.length&&!result.collectors.some(collector=>collector.trade_copies>0)&&<p>No trade matches.</p>}
           {card.dealer_trades.map(dealer=><div className={s.matchRow} key={dealer.entry}>
             <strong>{dealer.name}</strong><Link href={`/pros/${encodeURIComponent(dealer.slug)}#exchange-${dealer.entry}`}>View Trademat item</Link>
           </div>)}
         </section>
         {([[forSale,'marketplace','For sale','View listing'],[auctions,'auctions','Auctions','View auction']] as const)
           .map(([offers,id,title,action])=><section className={s.card} key={id} id={id}>
             <h2>{title}</h2>
             {id==='marketplace'&&result.collectors.filter(collector=>collector.sale_copies>0).map(collector=><div className={s.matchRow} key={collector.username}>
               <span>{collector.sale_copies} marked for sale by @{collector.username}</span>
               <Link href={'/collectors/'+encodeURIComponent(collector.username)}>View collector</Link>
             </div>)}
             {!offers.length&&<p>No confirmed live {id==='auctions'?'auctions':'listings'}.</p>}
             {offers.map((offer,index)=><div className={s.matchRow} key={offer.href+'-'+index}>
               <span>{id==='auctions'&&formatSetPrice(offer.amount,offer.currency)?'Current bid · ':''}
                 {formatSetPrice(offer.amount,offer.currency)??'See listing for price'}</span>
               <a href={offer.href}>{offer.seller ? `View listing at ${offer.seller}` : action}</a>
             </div>)}
           </section>)}
       </div>
     </div>
   </>}
 </main>;
}
