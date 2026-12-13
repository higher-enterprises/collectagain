'use client';

import {useEffect,useRef,useState} from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {directoryImage,listingCategories,type Listing} from '@/lib/directory';
import s from './directory.module.css';

const defaultCenter: [number,number] = [-121.293,38.8916];
const defaultZoom = 10.5;

function makePopupCard(listing: Listing) {
 const card = document.createElement('a');
 card.className = `${s.card} ${s.popupCard}`;
 card.href = '/pros/' + encodeURIComponent(listing.slug);
 const image = document.createElement('img');
 image.src = directoryImage(listing);
 image.alt = '';
 const info = document.createElement('div');
 const name = document.createElement('h3');
 name.textContent = listing.name;
 const category = document.createElement('p');
 category.textContent = listingCategories(listing).join(' · ');
 const location = listing.directory_locations?.find(place => place.city?.toLowerCase() === listing.city?.toLowerCase()
   && place.region?.toLowerCase() === listing.region?.toLowerCase()) ?? listing.directory_locations?.[0];
 const address = document.createElement('p');
 const cityState = [listing.city || location?.city, listing.region || location?.region].filter(Boolean).join(', ');
 const locality = [cityState,listing.postal_code || location?.postal_code].filter(Boolean).join(' ');
 address.textContent = [location?.address,locality].filter(Boolean).join(', ');
 info.append(name,category,address);
 if (listing.phone) {
   const phone = document.createElement('p');
   phone.textContent = listing.phone;
   info.append(phone);
 }
 const link = document.createElement('strong');
 link.textContent = 'View business →';
 info.append(link);
 card.append(image,info);
 return card;
}

export default function DirectoryMap({rows,selected,onSelect,city,state}: {
 rows:Listing[]; selected:string; onSelect:(slug:string)=>void;
 city?: string;
 state?: string;
}) {
 const el = useRef<HTMLDivElement>(null);
 const map = useRef<mapboxgl.Map|null>(null);
 const callback = useRef(onSelect);
 const showSelection = useRef<((slug:string)=>void)|null>(null);
 useEffect(()=>{callback.current=onSelect;},[onSelect]);
 const [error,setError] = useState('');
 const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

 useEffect(()=>{
   if (!token || !el.current) return;
   const container = el.current;
   let instance:mapboxgl.Map;
   try {
     instance = new mapboxgl.Map({
       container,accessToken:token,style:'mapbox://styles/mapbox/streets-v12',center:defaultCenter,zoom:defaultZoom,
     });
   } catch (e) {
     setError(String(e));
     return;
   }
   map.current = instance;
   instance.addControl(new mapboxgl.NavigationControl(),'top-right');
   const observer = new ResizeObserver(()=>instance.resize());
   observer.observe(container);
   return ()=>{
     observer.disconnect();
     instance.remove();
     map.current = null;
   };
 },[token]);

 useEffect(() => {
   const instance = map.current;
   if (!instance || !token) return;
   const request = new AbortController();
   const query = [city?.trim(), state].filter(Boolean).join(', ');
   const locate = async () => {
     if (query) {
       const params = new URLSearchParams({
         q: query, country: 'us', limit: '1',
         types: 'postcode,place,region', access_token: token,
       });
       const response = await fetch(
         'https://api.mapbox.com/search/geocode/v6/forward?' + params,
         {signal: request.signal},
       );
       if (!response.ok) return;
       const data = await response.json();
       const point = data.features?.[0]?.geometry?.coordinates;
       if (!request.signal.aborted && Array.isArray(point) && point.length === 2) {
         instance.jumpTo({center: [point[0], point[1]], zoom: city?.trim() ? defaultZoom : 6});
       }
     } else if (window.isSecureContext && navigator.geolocation) {
       navigator.geolocation.getCurrentPosition(position => {
         if (!request.signal.aborted) {
           instance.jumpTo({center: [position.coords.longitude, position.coords.latitude], zoom: defaultZoom});
         }
       }, () => {}, {timeout: 8000, maximumAge: 300000});
     }
   };
   const timer = window.setTimeout(() => { void locate().catch(() => {}); }, 450);
   return () => { window.clearTimeout(timer); request.abort(); };
 }, [city, state, token]);

 useEffect(()=>{
   const instance = map.current;
   if (!instance) return;
   const popup = new mapboxgl.Popup({
     closeButton:false,closeOnClick:true,focusAfterOpen:false,offset:16,
     className:s.directoryPopup,maxWidth:'none',
   });
   const markers = new Map<string,{listing:Listing;point:[number,number];marker:mapboxgl.Marker}>();
   let dismissTimer: number | undefined;
   let locked = false;
   const cancelDismiss = ()=>window.clearTimeout(dismissTimer);
   const dismissSoon = ()=>{
     cancelDismiss();
     dismissTimer = window.setTimeout(()=>{if (!locked) popup.remove();},180);
   };
   const show = (listing:Listing, point:[number,number], pinned=false)=>{
     cancelDismiss();
     locked = pinned;
     const card = makePopupCard(listing);
     card.onpointerenter = cancelDismiss;
     card.onpointerleave = dismissSoon;
     card.onfocus = cancelDismiss;
     card.onblur = dismissSoon;
     popup.setLngLat(point).setDOMContent(card);
     if (!popup.isOpen()) popup.addTo(instance);
   };
   const dismissOnEscape = (event:KeyboardEvent)=>{
     if (event.key === 'Escape') popup.remove();
   };
   const container = instance.getContainer();
   container.addEventListener('keydown',dismissOnEscape);
   for (const listing of rows) {
     if (listing.latitude == null || listing.longitude == null || listing.online_only) continue;
     const point: [number,number] = [listing.longitude,listing.latitude];
     const button = document.createElement('button');
     button.type = 'button';
     button.setAttribute('role','button');
     button.setAttribute('aria-label',listing.name);
     button.style.cssText = 'width:26px;height:26px;border:3px solid white;border-radius:50%;background:#df590b;box-shadow:0 2px 6px #0005;cursor:pointer';
     button.onpointerenter = event=>{if (event.pointerType !== 'touch') show(listing,point);};
     button.onpointerleave = dismissSoon;
     button.onfocus = ()=>show(listing,point);
     button.onblur = dismissSoon;
     button.onclick = event=>{
       event.stopPropagation();
       show(listing,point,true);
       callback.current(listing.slug);
     };
     const marker = new mapboxgl.Marker({element:button}).setLngLat(point).addTo(instance);
     markers.set(listing.slug,{listing,point,marker});
   }
   showSelection.current = slug=>{
     const match = markers.get(slug);
     if (!match) return;
     show(match.listing,match.point,true);
     instance.easeTo({center:match.point,zoom:Math.max(instance.getZoom(),12)});
   };
   return ()=>{
     cancelDismiss();
     container.removeEventListener('keydown',dismissOnEscape);
     popup.remove();
     markers.forEach(({marker})=>marker.remove());
     showSelection.current = null;
   };
 },[rows,token]);

 useEffect(()=>{
   if (selected) showSelection.current?.(selected);
 },[selected,rows,token]);

 return <>
   <div ref={el} style={{position:'absolute',inset:0}}/>
   {(!token || error) && <div style={{position:'relative',padding:20,background:'white'}}>
     {error || 'Configure NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN to enable the map.'}
   </div>}
 </>;
}
