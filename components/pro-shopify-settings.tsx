'use client';

import {useEffect,useState,type FormEvent} from 'react';
import {getSupabase} from '@/lib/supabase';
import styles from './my-businesses.module.css';

type Settings={domain:string;private_token:boolean;webhook_configured:boolean;checkout_host:string|null};

export default function ProShopifySettings({listingId}:{listingId:string}){
 const [settings,setSettings]=useState<Settings|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [loadFailed,setLoadFailed]=useState(false);
 const [formVersion,setFormVersion]=useState(0);

 useEffect(()=>{
   let active=true;
   async function load(){
     const {data,error}=await getSupabase().rpc('ca_dealer_shopify_settings',{l:listingId}).maybeSingle<Settings>();
     if(!active)return;
     setSettings(data);
     setLoadFailed(Boolean(error));
     if(error)setMessage('Could not load Shopify settings.');
     setLoading(false);
   }
   void load();
   return()=>{active=false;};
 },[listingId]);

 async function save(event:FormEvent<HTMLFormElement>){
   event.preventDefault();
   const form=new FormData(event.currentTarget);
   setBusy(true);
   setMessage('');
   try{
     const args={
       l:listingId,shop:String(form.get('domain')??'').trim().toLowerCase(),
       storefront_token:String(form.get('token')??''),use_private_token:form.has('privateToken'),
       signing_secret:String(form.get('secret')??''),custom_checkout_host:String(form.get('checkoutHost')??'').trim().toLowerCase(),
     };
     const sameShop=settings?.domain===args.shop;
     if((!sameShop||settings?.private_token!==args.use_private_token)&&!args.storefront_token.trim()){
       setMessage('Enter the Storefront access token for this store and token type.');
       return;
     }
     const {error}=await getSupabase().rpc('ca_dealer_shopify_save',args);
     if(error){setMessage('Could not save the connection. Check the store domain and credential fields.');return;}
     setSettings({
       domain:args.shop,private_token:args.use_private_token,checkout_host:args.custom_checkout_host||null,
       webhook_configured:Boolean(args.signing_secret.trim())||(sameShop&&Boolean(settings?.webhook_configured)),
     });
     setFormVersion(v=>v+1);
     setMessage('Shopify settings saved.');
   }catch{setMessage('Could not save Shopify settings.');}
   finally{setBusy(false);}
 }

 async function disconnect(){
   if(!window.confirm('Disconnect Shopify from this location? Its products and open checkout sections will become unavailable.'))return;
   setBusy(true);
   setMessage('');
   try{
     const {error}=await getSupabase().rpc('ca_dealer_shopify_disconnect',{l:listingId});
     if(error){setMessage('Could not disconnect Shopify.');return;}
     setSettings(null);
     setFormVersion(v=>v+1);
     setMessage('Shopify disconnected.');
   }catch{setMessage('Could not disconnect Shopify.');}
   finally{setBusy(false);}
 }

 return <section className={styles.card}>
   <h3>Shopify store</h3>
   <p>Show products from your Shopify store on this location’s Pros profile.</p>
   {!loading&&!loadFailed&&<p><span className={styles.connection}>{settings?'Connection saved':'Not connected'}</span>{settings&&<> {settings.domain}</>}</p>}
   {(loading||message)&&<p role="status">{loading?'Loading Shopify settings…':message}</p>}
   {!loading&&!loadFailed&&<form key={formVersion} onSubmit={save}>
     <fieldset className={styles.form} disabled={busy}>
       <div className={styles.fields}>
         <label>Shopify store domain
           <input name="domain" required maxLength={77} placeholder="your-store.myshopify.com" defaultValue={settings?.domain}/>
           <small>Use the store’s myshopify.com address.</small>
         </label>
         <label>Storefront access token
           <input name="token" type="password" autoComplete="off" maxLength={512} required={!settings}/>
           {settings&&<small>Leave blank to keep the saved token.</small>}
         </label>
       </div>
       <label className={styles.checkbox}>
         <input name="privateToken" type="checkbox" defaultChecked={settings?.private_token}/> Use a private Storefront token
       </label>
       <details className={styles.advanced} open={settings?.webhook_configured||Boolean(settings?.checkout_host)||undefined}>
         <summary>Checkout settings (optional)</summary>
         <div className={styles.fields}>
           <label>Order webhook signing secret
             <input name="secret" type="password" autoComplete="off" maxLength={512}/>
             <small>{settings?.webhook_configured?'Secret saved. Leave blank to keep it.':'Used to reconcile completed Shopify orders with the Collect Again bag.'}</small>
           </label>
           <label>Custom checkout hostname
             <input name="checkoutHost" maxLength={253} defaultValue={settings?.checkout_host??''} placeholder="checkout.your-store.com"/>
             <small>Fill this in if Shopify checkout uses a different hostname.</small>
           </label>
         </div>
       </details>
       <div className={styles.actions}>
         <button className={styles.primary} type="submit">{busy?'Saving…':'Save Shopify connection'}</button>
         {settings&&<button className={styles.secondary} type="button" onClick={()=>void disconnect()}>Disconnect Shopify</button>}
       </div>
     </fieldset>
   </form>}
 </section>;
}
