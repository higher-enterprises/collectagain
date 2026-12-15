import {redirect} from 'next/navigation';
import {physicalCategories,legacyCategoryFilter,searchUrl} from '@/lib/directory';
import {getDirectory} from '@/lib/directory-server';
import {DirectorySearch} from '@/components/directory';

export const dynamic = 'force-dynamic';

export default async function Page({searchParams}: {
 searchParams:Promise<{q?:string;location?:string;city?:string;state?:string;category?:string}>;
}) {
 const initial=await searchParams;
 const category=legacyCategoryFilter(initial.category??'');
 if(physicalCategories.includes(category)){
   const query=new URLSearchParams();
   for(const key of ['q','location','city','state'] as const){
     const value=initial[key];
     if(typeof value==='string'&&value)query.set(key,value);
   }
   redirect(searchUrl(category)+(query.size?'?'+query.toString():''));
 }
 const listings=await getDirectory();
 return <DirectorySearch key={JSON.stringify(initial)} listings={listings} initial={initial}/>;
}
