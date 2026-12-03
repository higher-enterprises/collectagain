import CommercialInquiry from '@/components/commercial-inquiry';
import {getDirectory} from '@/lib/directory-server';
import {DirectoryDetail} from '@/components/directory';
import {notFound} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{slug:string}>}){const {slug}=await params;const listing=(await getDirectory()).find(x=>x.slug===slug);if(!listing)notFound();return <><DirectoryDetail listing={listing}/><CommercialInquiry listingId={listing.id}/></>}
