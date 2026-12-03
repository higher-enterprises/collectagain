import {getDirectory} from '@/lib/directory-server';
import {DirectoryHome} from '@/components/directory';
export const dynamic='force-dynamic';
export default async function Page(){return <DirectoryHome listings={await getDirectory()}/>}
