import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { provisionSellerCommerce } from '@/lib/mercur/provision-seller';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const reply = (body: object, status = 200) => NextResponse.json(body, { status });

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return reply({ error: 'Unauthorized' }, 401);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const auth = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error: authError } = await auth.auth.getUser(token);
    if (authError || !user?.email_confirmed_at) return reply({ error: 'Verified sign in required' }, 401);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return reply({ error: 'Invalid request' }, 400);
    const listingId = String(body.listingId || '');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(listingId)) return reply({ error: 'Invalid business identifier' }, 400);
    const manager = await auth.rpc('ca_business_manager', { l: listingId });
    if (manager.error || manager.data !== true) return reply({ error: 'Business access denied' }, 403);
    const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
    const claim = await db.from('business_claims').select('id').eq('listing_id', listingId).eq('status', 'approved').not('reviewed_at', 'is', null).not('reviewed_by', 'is', null).or('proof_path.not.is.null,review_note.like.Administrator attested evidence review: *').limit(1);
    if (claim.error) throw claim.error;
    if (!claim.data?.length) return reply({ error: 'Business approval required' }, 403);
    const listing = await db.from('directory_listings').select('id,name').eq('id', listingId).eq('published', true).eq('is_demo', false).single();
    if (listing.error) throw listing.error;
    const address = {
      address_1: String(body.address?.address_1 || '').trim(),
      address_2: String(body.address?.address_2 || '').trim(),
      city: String(body.address?.city || '').trim(),
      province: String(body.address?.province || '').trim(),
      postal_code: String(body.address?.postal_code || '').trim(),
      country_code: String(body.address?.country_code || 'us').toLowerCase(),
    };
    if (!address.address_1 || !address.city || !address.province || !address.postal_code || address.country_code !== 'us') return reply({ error: 'Complete US fulfillment address required' }, 400);
    const configuration = await provisionSellerCommerce(listingId, listing.data.name, address);
    return reply({ success: true, commerce_ready: configuration.commerce_ready, provisioned_at: configuration.provisioned_at });
  } catch (error) {
    console.error('Commerce provisioning failed', error);
    return reply({ error: 'Unable to provision commerce infrastructure' }, 502);
  }
}
