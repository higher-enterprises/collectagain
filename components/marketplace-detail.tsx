'use client';
import {useState,useEffect,useRef} from 'react';
import Link from 'next/link';
import {Heart,Maximize2,ShoppingBag,ChevronLeft,ChevronRight,Package,List,User,Layers,ChartNoAxesColumn,Store} from 'lucide-react';
import type {Detail} from '@/lib/shopify/detail';
import type {MarketplaceProduct} from '@/lib/shopify/types';
import styles from './marketplace-detail.module.css';
const contextual:Record<string,[string,string[]][]> = {
 'Sports Cards':[['Player Profile',['player','team']],['Set Information',['set','series','manufacturer']]],
 'Trading Cards':[['Character Profile',['character','franchise']],['Set Information',['set','series']]],
 'Comics':[['Characters',['character']],['Series Information',['series','issue','publisher']]],
 'Toys & Figures':[['Character Profile',['character','franchise']],['Product Line',['product_line','series','manufacturer']]],
 'Coins & Currency':[['Mint Information',['mint','country_of_origin']]], 'Stamps':[['Issue Information',['issue','country_of_origin']]],
 'Sports Memorabilia':[['Athlete Profile',['player','team']],['Event Information',['event']]],
 'Antiques & Vintage':[['Manufacturer',['manufacturer','brand']]], 'Video Games':[['Developer Profile',['developer','publisher']]],
 'Vinyl & Music':[['Artist Profile',['artist']],['Album Information',['album']]], 'Movies & TV':[['Production Information',['franchise','series']]],
 'Books & Magazines':[['Author Profile',['author']],['Publication Information',['publisher','issue']]], 'Art':[['Artist Profile',['artist']]], 'Sneakers':[['Brand Profile',['brand']],['Model Information',['model']]]
};
const label=(key:string)=>key.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const money=(amount:string|number,currency:string)=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(Number(amount));
export default function MarketplaceDetail({product,related,dealer}:{product:Detail;related:MarketplaceProduct[];dealer?:{slug:string;name:string}}) {
 const [image,setImage]=useState(0),[zoom,setZoom]=useState(false),[tab,setTab]=useState('Description');
 const [variantId,setVariantId]=useState(product.variants.nodes.find(v=>v.availableForSale)?.id??product.variants.nodes[0]?.id??'');
 const [quantity,setQuantity]=useState(1),[saved,setSaved]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const rail=useRef<HTMLDivElement>(null);
 const watchId=dealer?`${dealer.slug}:${product.id}`:product.id;
 const variant=product.variants.nodes.find(v=>v.id===variantId);
 const images=product.images.nodes; const metadata=product.metadata;
 const detailsLabel=product.category.includes('Cards')?'Card Details':product.category==='Coins & Currency'?'Coin & Currency Details':'Item Details';
 const tabs=[{name:'Description',Icon:List,keys:[] as string[]},{name:detailsLabel,Icon:Package,keys:Object.keys(metadata)},...(contextual[product.category]??[]).filter(([,keys])=>keys.some(k=>metadata[k])).map(([name,keys])=>({name,Icon:name.includes('Profile')?User:Layers,keys})),{name:'Market Snapshot',Icon:ChartNoAxesColumn,keys:[]}];
 const active=tabs.find(t=>t.name===tab)??tabs[0];
 useEffect(()=>{try{setSaved(JSON.parse(localStorage.getItem('ca-watchlist')??'[]').includes(watchId));}catch{}},[watchId]);
 function toggleSave(){try{const ids:string[]=JSON.parse(localStorage.getItem('ca-watchlist')??'[]');const next=ids.includes(watchId)?ids.filter(id=>id!==watchId):[...ids,watchId];localStorage.setItem('ca-watchlist',JSON.stringify(next));setSaved(next.includes(watchId));}catch{setMessage('Unable to save watchlist on this device.');}}
 async function add(){setBusy(true);setMessage('');try{const res=await fetch(dealer?'/api/marketplace/dealer-bag':'/api/marketplace/cart',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(dealer?{action:'add',seller:dealer.slug,handle:product.handle,variantId,quantity}:{variantId,quantity})});const data=await res.json();if(!res.ok)throw Error(data.error);setMessage('Added to shopping bag.');}catch(e){setMessage(e instanceof Error?e.message:'Unable to add item.');}finally{setBusy(false);}}
 const summary=['condition','set','card_number','player','team','brand','manufacturer','year','model'].filter(k=>metadata[k]).slice(0,6);
 return <div className={styles.page}>
 <div className={styles.crumb}><Link href="/marketplace">Marketplace</Link> / {product.category} / {product.title}</div>
 <div className={styles.layout}><div className={styles.content}>
 <div className={styles.hero}><div className={styles.gallery}><div className={styles.thumbs}>{images.map((img,i)=><button key={i} aria-label={`View image ${i+1}`} aria-pressed={image===i} onClick={()=>setImage(i)}><img src={img.url} alt={img.altText??`Product image ${i+1}`}/></button>)}</div><div className={styles.mainImage}>{images[image]?<><img src={images[image].url} alt={images[image].altText??product.title}/><button className={styles.expand} onClick={()=>setZoom(true)} aria-label="Enlarge image"><Maximize2 size={20}/></button></>:<span>No image available</span>}</div></div>
 <div className={styles.basics}><span className={styles.category}>{product.category}</span><h1>{product.title}</h1><div className={styles.priceRow}>{variant&&<strong>{money(variant.price.amount,variant.price.currencyCode)}</strong>}<span className={styles.stock}>{variant?.availableForSale?'● In stock':'Sold out'}</span></div><dl>{summary.map(k=><div key={k}><dt>{label(k)}</dt><dd>{metadata[k]}</dd></div>)}</dl>{!summary.length&&<p>Additional collectible details have not been supplied.</p>}</div></div>
 <div className={styles.tabSection}><div className={styles.tabs} aria-label="Product information">{tabs.map(({name,Icon})=><button key={name} aria-pressed={active.name===name} onClick={()=>setTab(name)}><Icon size={19}/>{name}</button>)}</div><section className={styles.panel}><h2>{active.name}</h2>{active.name==='Description'?<p className={styles.description}>{product.description||'No description provided.'}</p>:active.name==='Market Snapshot'?<p>Verified sales and trade history are not available yet.</p>:<><dl>{active.keys.filter(k=>metadata[k]).map(k=><div key={k}><dt>{label(k)}</dt><dd>{metadata[k]}</dd></div>)}</dl>{!active.keys.length&&<p>No additional details provided.</p>}{active.name!==detailsLabel&&<p className={styles.muted}>Resource information shown from listing metadata. Directory narratives are not connected yet.</p>}</>}</section></div>
 <section className={styles.related}><h2>Related Listings</h2>{related.length?<div className={styles.carousel}><button aria-label="Previous listings" onClick={()=>rail.current?.scrollBy({left:-500,behavior:'smooth'})}><ChevronLeft/></button><div ref={rail} className={styles.rail}>{related.map(p=><Link key={p.id} href={`/marketplace/${encodeURIComponent(p.handle??'')}`} className={styles.relatedCard}>{p.image?<img src={p.image} alt={p.name}/>:<div>No image available</div>}<span>{p.name}</span><strong>{money(p.price,p.currency)}</strong></Link>)}</div><button aria-label="Next listings" onClick={()=>rail.current?.scrollBy({left:500,behavior:'smooth'})}><ChevronRight/></button></div>:<p>No related listings available.</p>}</section>
 </div><section className={styles.checkout}><div className={styles.seller}><Store size={30}/><div><strong>{dealer?<Link href={`/marketplace/stores/${encodeURIComponent(dealer.slug)}`}>{dealer.name}</Link>:"Collect Again"}</strong><p>{dealer?"Dealer checkout":"Marketplace checkout"}</p>{product.vendor&&<small>Vendor: {product.vendor}</small>}</div></div>{product.variants.nodes.length>1&&<label>Option<select value={variantId} onChange={e=>{setVariantId(e.target.value);setQuantity(1);}}>{product.variants.nodes.map(v=><option key={v.id} value={v.id}>{v.title}{!v.availableForSale?' — Sold out':''}</option>)}</select></label>}<div className={styles.quantity}><button aria-label="Decrease quantity" disabled={quantity<=1} onClick={()=>setQuantity(q=>q-1)}>−</button><strong>{quantity}</strong><button aria-label="Increase quantity" disabled={quantity>=99} onClick={()=>setQuantity(q=>q+1)}>+</button></div><button className={styles.add} disabled={!variant?.availableForSale||busy} onClick={add}><ShoppingBag size={20}/>{busy?'Adding…':'Add to Cart'}</button><button className={styles.watch} onClick={toggleSave}><Heart size={20} fill={saved?'currentColor':'none'}/>{saved?'Saved to Watchlist':'Add to Watchlist'}</button><p className={styles.muted}>Watchlist saved on this device.</p>{message&&<p role="status">{message}</p>}<Link className={styles.bag} href="/marketplace/cart">View shopping bag</Link><div className={styles.shipping}><Package size={24}/><div><strong>Shipping & fulfillment</strong><p>Shipping options and charges are confirmed at checkout.</p></div></div></section></div>
 {zoom&&images[image]&&<div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Enlarged product image" onClick={()=>setZoom(false)}><button onClick={()=>setZoom(false)} aria-label="Close image">×</button><img src={images[image].url} alt={product.title}/></div>}
 </div>;
}
