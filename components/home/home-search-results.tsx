import HomeSearchResultsGrid from './home-search-results-grid';

import { getMarketplaceProducts } from '@/lib/shopify/products';
import { getDealerMarketplaceProducts } from '@/lib/shopify/dealer-inventory';

export default async function HomeSearchResults() {
  const deadline = AbortSignal.timeout(6000);

  const [main, dealers] = await Promise.allSettled([
    getMarketplaceProducts(deadline),
    getDealerMarketplaceProducts(deadline),
  ]);

  const mainProducts =
    main.status === 'fulfilled'
      ? main.value
      : [];

  const dealerProducts =
    dealers.status === 'fulfilled'
      ? dealers.value.products
      : [];

  const inventory = [
    ...dealerProducts,
    ...mainProducts,
  ];

  const failed =
    main.status === 'rejected' ||
    dealers.status === 'rejected' ||
    (
      dealers.status === 'fulfilled' &&
      dealers.value.incomplete
    );

  return (
    <HomeSearchResultsGrid
      inventory={inventory}
      failed={failed}
    />
  );
}