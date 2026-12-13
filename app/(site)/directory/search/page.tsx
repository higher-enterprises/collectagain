import {getDirectory} from '@/lib/directory-server';
import {DirectorySearch} from '@/components/directory';

export const dynamic = 'force-dynamic';

export default async function Page({searchParams}: {
 searchParams:Promise<{q?:string;location?:string;city?:string;state?:string;category?:string}>;
}) {
 const [listings,initial] = await Promise.all([getDirectory(),searchParams]);
 return <DirectorySearch key={JSON.stringify(initial)} listings={listings} initial={initial}/>;
}
