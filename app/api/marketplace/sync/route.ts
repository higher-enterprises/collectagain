import { NextResponse } from 'next/server';
import { syncMarketplaceIndex } from '@/lib/shopify/marketplace-index';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
    const secret = process.env.CRON_SECRET;

    if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const count = await syncMarketplaceIndex();
        return NextResponse.json({ success: true, count });
    } catch (error) {
        const details = error instanceof Error ? error.message : JSON.stringify(error);
        console.error('[Marketplace sync]', details);

        if (process.env.NODE_ENV === 'development') {
            return NextResponse.json({ error: 'Sync failed', details }, { status: 502 });
        }

        return NextResponse.json({ error: 'Sync failed' }, { status: 502 });
    }
}

export const GET = POST;
