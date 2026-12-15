import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import MarketplaceDetail from '@/components/marketplace-detail';
import { findIndexedProduct, loadIndexedDetail, relatedIndexedProducts } from '@/lib/shopify/indexed-detail';
import { categorySlug, marketplaceProductUrl } from '@/lib/shopify/product-url';
export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ handle: string; product: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const item = await findIndexedProduct((await params).product);
    if (!item) return {};
    return { title: `${item.name} | Collect Again`, alternates: { canonical: `https://collectagain.com${marketplaceProductUrl(item)}` } };
}
export default async function Page({ params }: Props) {
    const { handle: category, product: handle } = await params;
    const item = await findIndexedProduct(handle);
    if (!item) notFound();
    if (category !== categorySlug(item.category)) permanentRedirect(marketplaceProductUrl(item));
    const product = await loadIndexedDetail(item);
    if (!product) notFound();
    const related = await relatedIndexedProducts(item).catch(() => []);
    return <MarketplaceDetail key={product.id} product={product} related={related}/>;
}
