import 'server-only';
import { createClient } from '@supabase/supabase-js';

export type SellerCommerceConfiguration = {
  listing_id: string;
  seller_id: string;
  state: string;
  sales_channel_id: string | null;
  shipping_profile_id: string | null;
  stock_location_id: string | null;
  fulfillment_set_id: string | null;
  service_zone_id: string | null;
  fulfillment_provider_id: string | null;
  stripe_account_id: string | null;
  commerce_ready: boolean;
  provisioning_error: string | null;
  provisioned_at: string | null;
};

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('Supabase configuration missing');
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function getCommerceConfiguration(
  listingId: string
): Promise<SellerCommerceConfiguration> {
  const { data, error } = await database()
    .from('mercur_business_connections')
    .select('*')
    .eq('listing_id', listingId)
    .single();

  if (error || !data?.seller_id) {
    throw new Error('Marketplace seller is not connected');
  }

  return data as SellerCommerceConfiguration;
}

type ConfigurationUpdate = Partial<
  Pick<
    SellerCommerceConfiguration,
    | 'sales_channel_id'
    | 'shipping_profile_id'
    | 'stock_location_id'
    | 'fulfillment_set_id'
    | 'service_zone_id'
    | 'fulfillment_provider_id'
    | 'stripe_account_id'
    | 'commerce_ready'
    | 'provisioning_error'
    | 'provisioned_at'
  >
>;

export async function updateCommerceConfiguration(
  listingId: string,
  sellerId: string,
  changes: ConfigurationUpdate
): Promise<SellerCommerceConfiguration> {
  const { data, error } = await database()
    .from('mercur_business_connections')
    .update({
      ...changes,
      updated_at: new Date().toISOString(),
    })
    .eq('listing_id', listingId)
    .eq('seller_id', sellerId)
    .eq('state', 'connected')
    .select('*')
    .single();

  if (error || !data) {
    throw new Error('Unable to update commerce configuration');
  }

  return data as SellerCommerceConfiguration;
}

export async function requireCommerceConfiguration(
  listingId: string
) {
  const configuration =
    await getCommerceConfiguration(listingId);

  if (
    configuration.state !== 'connected' ||
    !configuration.commerce_ready ||
    !configuration.sales_channel_id ||
    !configuration.shipping_profile_id ||
    !configuration.stock_location_id
  ) {
    throw new Error(
      'Marketplace fulfillment setup is incomplete'
    );
  }

  return {
    sellerId: configuration.seller_id,
    salesChannelId: configuration.sales_channel_id,
    shippingProfileId: configuration.shipping_profile_id,
    stockLocationId: configuration.stock_location_id,
    stripeAccountId: configuration.stripe_account_id,
  };
}