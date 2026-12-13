import {getSupabase} from './supabase';

export const setMatchSources=[
 ['collections','Collections'],
 ['trademats','Trademats'],
 ['marketplace','Marketplace'],
 ['auctions','Auctions'],
] as const;
export type SetMatchSource=typeof setMatchSources[number][0];
export const allSetMatchSources=setMatchSources.map(([id])=>id);
export const setCardHref=(collection:string,slot:string)=>'/my-collection/set-builder/'+encodeURIComponent(collection)+'/'+encodeURIComponent(slot);

export function formatSetPrice(amount:number|string|null,currency:string|null){
 if(amount===null||!currency)return null;
 const value=Number(amount);
 return Number.isFinite(value)?new Intl.NumberFormat('en-US',{style:'currency',currency}).format(value):null;
}

export type DealerOffer = {kind: 'sale'; href: string; amount: number; currency: string; seller: string};

export function catalogTitleKey(title: string) {
  // A copy's serial number is separate from its checklist identity.
  const name = title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\b(\d{4})\s*[–—/-]\s*(?:\d{2})?(\d{2})\b/g, '$1 $2')
    .replace(/\b\d+\s*\/\s*\d+\b/g, '');
  return (name.match(/[a-z0-9]+/g) ?? []).sort().join(' ');
}

export async function fetchDealerOffers(collection: string, slot?: string): Promise<{
  offers: Record<string, DealerOffer[]>; incomplete: boolean;
}> {
  const {data: {session}} = await getSupabase().auth.getSession();
  if (!session) throw new Error('Sign in again.');
  const response = await fetch('/api/set-match-shopify', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`},
    body: JSON.stringify({collection, slot}),
  });
  if (!response.ok) throw new Error('Dealer inventory could not be loaded.');
  return response.json();
}

export function addDealerOffers<T extends {sales: number; offers: {href: string}[]}>(match: T, offers: DealerOffer[]): T {
  const incoming = new Map(offers.map(offer => [offer.href, offer]));
  const existing = new Set(match.offers.map(offer => offer.href));
  return {
    ...match,
    offers: [...match.offers.filter(offer => !incoming.has(offer.href)), ...incoming.values()],
    sales: Number(match.sales) + [...incoming.keys()].filter(href => !existing.has(href)).length,
  };
}
