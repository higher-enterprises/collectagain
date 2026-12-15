import Link from 'next/link';
import { notFound } from 'next/navigation';
import { featuredDemo } from '@/components/home/featured-demo-data';
export default async function Preview({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const item=featuredDemo.find(p=>p.id===slug);
 if(!item) notFound();
 return <main style={{maxWidth:960,margin:'40px auto',padding:'24px'}}><Link href="/eras">← Discover</Link><h1>{item.title}</h1><img src={`/images/home/featured-demo/${item.id}.webp`} alt={item.title} style={{width:'100%',maxWidth:320,objectFit:'contain'}}/><p>{item.intro}</p><p>Illustrative catalog preview.</p><Link href="/catalog">Explore the catalog →</Link></main>;
}
