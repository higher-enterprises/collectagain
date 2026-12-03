import { notFound } from 'next/navigation';
import { getDetail, getRelated } from '@/lib/shopify/detail';
import MarketplaceDetail from '@/components/marketplace-detail';
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export default async function Page({params}:{params:Promise<{handle:string}>}) {
    const {handle} = await params;
    const product = await getDetail(handle);
    if (!product) notFound();
    const related = await getRelated(handle, product.id).catch(error=>{console.error('[Related listings]',error);return [];});
    return <MarketplaceDetail key={product.id} product={product} related={related}/>;
}
