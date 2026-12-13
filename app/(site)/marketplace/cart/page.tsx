'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';

type Money={amount:string;currencyCode:string};
type Cart={checkoutUrl?:string;cost?:{subtotalAmount:Money};lines:{nodes:{
 id:string;quantity:number;merchandise:{title:string;product:{title:string};image:{url:string}|null};cost:{totalAmount:Money};
}[]}};
type Section={id:string;seller:string;status:string;cart:Cart|null;unavailable?:boolean};
type Order={id:string;seller:string;paymentStatus:string|null};
const format=(money:Money)=>new Intl.NumberFormat('en-US',{style:'currency',currency:money.currencyCode}).format(Number(money.amount));
async function read(path:string){
 const res=await fetch(path,{cache:'no-store'});
 const result=await res.json();
 if(!res.ok)throw new Error(result.error);
 return result;
}
export default function Page(){
 const [cart,C]=useState<Cart|null>(null),[sections,S]=useState<Section[]>([]),[orders,O]=useState<Order[]>([]);
 const [loading,L]=useState(true),[error,E]=useState(''),[busy,B]=useState(false);
 const refreshing=useRef(false);
 const revision=useRef(0);
 const refresh=useCallback(async()=>{
   if(refreshing.current)return;
   refreshing.current=true;
   const current=++revision.current;
   try{
     const [main,dealer]=await Promise.allSettled([read('/api/marketplace/cart'),read('/api/marketplace/dealer-bag')]);
     if(current!==revision.current)return;
     if(main.status==='fulfilled')C(main.value.cart);
     if(dealer.status==='fulfilled'){S(dealer.value.sections);O(dealer.value.recentOrders);}
     E(main.status==='rejected'||dealer.status==='rejected'?'Some shopping bag details could not be refreshed.':'');
   }finally{refreshing.current=false;if(current===revision.current)L(false);}
 },[]);
 useEffect(()=>{
   void refresh();
   const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh();},12000);
   const onReturn=()=>{void refresh();};
   window.addEventListener('focus',onReturn);
   window.addEventListener('pageshow',onReturn);
   return ()=>{window.clearInterval(timer);window.removeEventListener('focus',onReturn);window.removeEventListener('pageshow',onReturn);};
 },[refresh]);
 async function change(section:string,action:'update'|'checkout',lineId?:string,quantity?:number){
   if(busy)return;
   B(true);E('');
   try{
     const response=await fetch('/api/marketplace/dealer-bag',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({section,action,lineId,quantity})});
     const data=await response.json();
     if(!response.ok)throw new Error(data.error);
     if(action==='checkout')window.location.assign(data.checkoutUrl);
     else S(prev=>prev.flatMap(group=>group.id!==section?[group]:data.totalQuantity?[{...group,cart:data}]:[]));
     ++revision.current;
   }catch(e){E((e as Error).message);}finally{B(false);}
 }
 const groups=[...(cart?.lines.nodes.length?[{id:'collect-again',seller:'Collect Again',status:'active',cart}]:[]),...sections];
 return <section className="landing">
   <h2>Shopping bag</h2>
   {loading&&<p>Loading…</p>}
   {error&&<p role="alert">{error}</p>}
   {orders.map(order=><p role="status" key={order.id}>{order.seller} order received
     {order.paymentStatus&&order.paymentStatus!=='paid'?` · ${order.paymentStatus.replaceAll('_',' ')}`:''}.</p>)}
   {!loading&&!groups.length&&<div className="empty">Your shopping bag is empty.</div>}
   {groups.map(group=><section key={group.id} style={{margin:'24px 0'}}>
     <h3>{group.seller}</h3>
     {group.status==='checkout'&&<p>Checkout started</p>}
     {!group.cart&&<p>This dealer bag is temporarily unavailable.</p>}
     {group.cart?.lines.nodes.map(line=><div key={line.id} style={{display:'flex',gap:16,padding:16,borderBottom:'1px solid var(--line)'}}>
       {line.merchandise.image&&<img width={80} src={line.merchandise.image.url} alt=""/>}
       <div><strong>{line.merchandise.product.title}</strong>
         {line.merchandise.title&&line.merchandise.title!=='Default Title'&&<p>{line.merchandise.title}</p>}
         <p>Quantity: {line.quantity}</p><p>{format(line.cost.totalAmount)}</p>
         {group.id!=='collect-again'&&group.status==='active'&&<div style={{display:'flex',gap:12}}>
           <button disabled={busy||line.quantity<=1} onClick={()=>void change(group.id,'update',line.id,line.quantity-1)}>Decrease</button>
           <button disabled={busy||line.quantity>=99} onClick={()=>void change(group.id,'update',line.id,line.quantity+1)}>Increase</button>
           <button disabled={busy} onClick={()=>void change(group.id,'update',line.id,0)}>Remove</button>
         </div>}
       </div>
     </div>)}
     {group.cart?.cost&&<p>Subtotal: {format(group.cart.cost.subtotalAmount)}</p>}
     {group.id==='collect-again'&&group.cart?.checkoutUrl&&<a className="primary" href={group.cart.checkoutUrl}>Checkout with Collect Again</a>}
     {group.id!=='collect-again'&&group.cart&&<button className="primary" disabled={busy} onClick={()=>void change(group.id,'checkout')}>
       {group.status==='checkout'?'Resume checkout with':'Checkout with'} {group.seller}
     </button>}
   </section>)}
   <Link className="outline" href="/marketplace">Browse marketplace</Link>
 </section>;
}
