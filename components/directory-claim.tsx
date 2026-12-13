import Link from 'next/link';
import type {Listing} from '@/lib/directory';
export default function ClaimForm({listing}:{listing:Listing}){return <main><h1>Claim {listing.name}</h1><Link href={'/business/verify?claim='+encodeURIComponent(listing.slug)}>Continue to Business Center →</Link></main>}
