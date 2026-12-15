import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { syncMarketplaceIndex } from '@/lib/shopify/marketplace-index';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
    const authorization = request.headers.get('authorization');
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!authorization?.startsWith('Bearer ')) {
        return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    }
    if (!url || !key) {
        return NextResponse.json({ error: 'Database not configured.' }, { status: 503 });
    }
    const token = authorization.slice(7);
    const client = createClient(url, key, {
        global: { headers: { Authorization: authorization } },
        auth: { persistSession: false, autoRefreshToken: false }
    });
    try {
        const { data: { user }, error: authError } = await client.auth.getUser(token);
        if (authError || !user) {
            return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
        }
        const { data: level, error: roleError } = await client.rpc('ca_membership_level');
        if (roleError || level !== 'admin') {
            return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
        }
        const count = await syncMarketplaceIndex();
        return NextResponse.json({ success: true, count });
    } catch (error) {
        console.error('[Admin marketplace sync]', error);
        return NextResponse.json({ error: 'Inventory synchronization failed.' }, { status: 502 });
    }
}
