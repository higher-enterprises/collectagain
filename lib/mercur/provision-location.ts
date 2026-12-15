import 'server-only';

import { mercurFetch } from './client';

import {
  updateCommerceConfiguration,
} from './configuration';

import {
  provisionMarketplaceDefaults,
} from './provision-defaults';

export type FulfillmentAddress = {
  address_1: string;
  address_2?: string;
  city: string;
  province?: string;
  postal_code: string;
  country_code: string;
};

export async function provisionSellerLocation(
  listingId: string,
  businessName: string,
  address: FulfillmentAddress
) {
  const secret = process.env.CA_PROVISIONING_SECRET;

  if (!secret) {
    throw new Error(
      'Commerce provisioning secret missing'
    );
  }

  const configuration =
    await provisionMarketplaceDefaults(listingId);

  if (!configuration.sales_channel_id) {
    throw new Error('Marketplace channel missing');
  }

  const result = await mercurFetch<{
    stock_location_id: string;
    fulfillment_set_id: string;
    service_zone_id: string;
    fulfillment_provider_id: string;
    seller_id: string;
    sales_channel_id: string;
  }>('/admin/ca-provision-location', {
    method: 'POST',
    headers: {
      'x-ca-provisioning-secret': secret,
    },
    body: JSON.stringify({
      listing_id: listingId,
      seller_id: configuration.seller_id,
      sales_channel_id:
        configuration.sales_channel_id,
      name: `${businessName} - Primary`,
      address,
    }),
  });

  if (
    result.seller_id !== configuration.seller_id ||
    result.sales_channel_id !==
      configuration.sales_channel_id ||
    !result.fulfillment_set_id ||
    !result.service_zone_id ||
    !result.fulfillment_provider_id ||
    !result.stock_location_id
  ) {
    throw new Error(
      'Invalid commerce provisioning response'
    );
  }

  return updateCommerceConfiguration(
    listingId,
    configuration.seller_id,
    {
      stock_location_id: result.stock_location_id,
      fulfillment_set_id: result.fulfillment_set_id,
      service_zone_id: result.service_zone_id,
      fulfillment_provider_id: result.fulfillment_provider_id,
      provisioning_error: null,
    }
  );
}