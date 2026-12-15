import { notFound, permanentRedirect } from 'next/navigation';
import { findIndexedProduct } from '@/lib/shopify/indexed-detail';
import { marketplaceProductUrl } from '@/lib/shopify/product-url';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: Promise<{ handle: string }> }) {
    const product = await findIndexedProduct((await params).handle);
    if (!product) notFound();
    permanentRedirect(marketplaceProductUrl(product));
}
