import 'server-only';
import { mercurFetch } from './client';

type SalesChannel = {
  id: string;
  name: string;
  is_disabled: boolean;
};

type ShippingProfile = {
  id: string;
  name: string;
  type: string;
};

export async function getMarketplaceDefaults() {
  const [channels, profiles] = await Promise.all([
    mercurFetch<{
      sales_channels: SalesChannel[];
    }>('/admin/sales-channels?limit=100'),

    mercurFetch<{
      shipping_profiles: ShippingProfile[];
    }>('/admin/shipping-profiles?limit=100'),
  ]);

  const enabled = channels.sales_channels.filter(
    channel => !channel.is_disabled
  );

  const channel =
    enabled.find(
      item => item.id === process.env.MERCUR_SALES_CHANNEL_ID
    ) ??
    (!process.env.MERCUR_SALES_CHANNEL_ID &&
    enabled.length === 1
      ? enabled[0]
      : undefined);

  const defaults = profiles.shipping_profiles.filter(
    profile => profile.type === 'default'
  );

  const profile =
    profiles.shipping_profiles.find(
      item => item.id === process.env.MERCUR_SHIPPING_PROFILE_ID
    ) ??
    (!process.env.MERCUR_SHIPPING_PROFILE_ID &&
    defaults.length === 1
      ? defaults[0]
      : undefined);

  if (!channel) {
    throw new Error(
      'Collect Again marketplace sales channel is not configured'
    );
  }

  if (!profile) {
    throw new Error(
      'Collect Again default shipping profile is not configured'
    );
  }

  return {
    salesChannelId: channel.id,
    shippingProfileId: profile.id,
  };
}