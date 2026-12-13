import {getDirectoryListing} from '@/lib/directory-server';
import {notFound} from 'next/navigation';
import ClaimForm from '@/components/directory-claim';

export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const listing=await getDirectoryListing(slug,true);
 if(!listing)notFound();
 return <ClaimForm listing={listing}/>;
}
