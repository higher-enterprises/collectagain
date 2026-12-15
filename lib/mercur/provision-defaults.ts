import 'server-only';

import {
  getCommerceConfiguration,
  updateCommerceConfiguration,
} from './configuration';

import {
  getMarketplaceDefaults,
} from './marketplace-defaults';

export async function provisionMarketplaceDefaults(
  listingId: string
) {
  const existing =
    await getCommerceConfiguration(listingId);

  if (existing.state !== 'connected') {
    throw new Error('Seller activation required');
  }

  if (
    existing.sales_channel_id &&
    existing.shipping_profile_id
  ) {
    return existing;
  }

  const defaults = await getMarketplaceDefaults();

  return updateCommerceConfiguration(
    listingId,
    existing.seller_id,
    {
      sales_channel_id:
        existing.sales_channel_id ??
        defaults.salesChannelId,

      shipping_profile_id:
        existing.shipping_profile_id ??
        defaults.shippingProfileId,
    }
  );
}