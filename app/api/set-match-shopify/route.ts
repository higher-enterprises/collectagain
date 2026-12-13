import {createClient} from '@supabase/supabase-js';
import {NextResponse} from 'next/server';
import {searchDealerInventory} from '@/lib/shopify/set-inventory';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function POST(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return NextResponse.json({error: 'Sign in again.'}, {status: 401});

  try {
    const {collection, slot} = await request.json();
    if (typeof collection !== 'string' || !uuid.test(collection)
        || (slot !== undefined && (typeof slot !== 'string' || !uuid.test(slot)))) {
      return NextResponse.json({error: 'Invalid checklist request.'}, {status: 400});
    }

    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: {persistSession: false}, global: {headers: {Authorization: `Bearer ${token}`}},
    });
    const {data: {user}} = await db.auth.getUser(token);
    if (!user) return NextResponse.json({error: 'Sign in again.'}, {status: 401});

    const slots = [];
    for (let from = 0;; from += 500) {
      const query = slot
        ? db.rpc('ca_find_set_matches', {p_collection: collection, p_slot: slot, p_sources: []})
        : db.rpc('ca_collection_build_checklist', {p_collection: collection});
      const {data, error} = await query.order('slot_number').range(from, from + 499);
      if (error) throw error;
      slots.push(...data);
      if (data.length < 500) break;
    }
    return NextResponse.json(await searchDealerInventory(slots), {headers: {'Cache-Control': 'no-store'}});
  } catch {
    return NextResponse.json({error: 'Dealer inventory could not be loaded.'}, {status: 503});
  }
}
