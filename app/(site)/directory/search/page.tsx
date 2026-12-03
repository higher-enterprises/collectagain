import {getDirectory} from '@/lib/directory-server';
import {DirectorySearch} from '@/components/directory';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{q?:string;location?:string;category?:string}>}){return <DirectorySearch listings={await getDirectory()} initial={await searchParams}/>}
