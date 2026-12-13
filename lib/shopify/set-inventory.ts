import 'server-only';
import {dealerListingSlugs, dealerProductUrl, getDealer} from './dealers';
import {getProCatalogPage} from './pro-items';
import {catalogTitleKey, type DealerOffer} from '../set-match-search';

type Slot = {slot_id: string; catalog_options: {id: string; name: string}[]};

export async function searchDealerInventory(slots: Slot[]) {
  const byCatalog = new Map<string, string>();
  const byTitle = new Map<string, Set<string>>();
  for (const slot of slots) {
    for (const item of slot.catalog_options) {
      byCatalog.set(item.id.toLowerCase(), slot.slot_id);
      const key = catalogTitleKey(item.name);
      if (!key) continue;
      const ids = byTitle.get(key) ?? new Set<string>();
      ids.add(slot.slot_id);
      byTitle.set(key, ids);
    }
  }

  const offers: Record<string, DealerOffer[]> = {};
  if (!byCatalog.size) return {offers, incomplete: false};

  const slugs = await dealerListingSlugs();
  const deadline = Date.now() + 20_000;
  let next = 0;
  let incomplete = false;

  async function searchDealer(slug: string) {
    const dealer = await getDealer(slug);
    if (!dealer) return;
    let after: string | undefined;
    do {
      if (Date.now() >= deadline) {
        incomplete = true;
        return;
      }
      const page = await getProCatalogPage(dealer.shop, {limit: 100, after, includeCatalogId: true});
      for (const product of page.nodes) {
        if (!product.availableForSale) continue;
        const catalogId = product.catalogIdField?.value.trim().toLowerCase();
        const titleSlots = byTitle.get(catalogTitleKey(product.title));
        const slot = catalogId ? byCatalog.get(catalogId)
          : titleSlots?.size === 1 ? titleSlots.values().next().value : undefined;
        if (!slot) continue;
        const price = product.priceRange.minVariantPrice;
        const amount = Number(price.amount);
        if (!Number.isFinite(amount) || amount < 0) continue;
        const href = dealerProductUrl(slug, product.handle);
        const matches = offers[slot] ??= [];
        if (matches.some(offer => offer.href === href)) continue;
        matches.push({kind: 'sale', href, amount, currency: price.currencyCode, seller: dealer.listing.name});
      }
      if (!page.pageInfo.hasNextPage) return;
      if (!page.pageInfo.endCursor || page.pageInfo.endCursor === after) {
        incomplete = true;
        return;
      }
      after = page.pageInfo.endCursor;
    } while (after);
  }

  await Promise.all(Array.from({length: Math.min(4, slugs.length)}, async () => {
    while (next < slugs.length && Date.now() < deadline) {
      try {
        await searchDealer(slugs[next++]);
      } catch {
        incomplete = true;
      }
    }
  }));
  return {offers, incomplete: incomplete || next < slugs.length};
}
