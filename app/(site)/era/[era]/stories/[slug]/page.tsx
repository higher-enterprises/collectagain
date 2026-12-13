import {notFound} from 'next/navigation';
import Link from 'next/link';
import {parseEra} from '@/lib/eras';
import {stories} from '@/lib/era-stories';
export default async function Story({params}:{params:Promise<{era:string;slug:string}>}){const p=await params;const story=stories.find(s=>s.decade===parseEra(p.era)&&s.slug===p.slug);if(!story)notFound();return <article style={{maxWidth:900,margin:'32px auto',padding:24}}><Link href={`/era/${p.era}`}>← Back to {p.era}</Link><h1 style={{fontSize:42,margin:'24px 0'}}>{story.title}</h1><img src={story.image} alt="1980s collectibles" style={{width:'100%',borderRadius:20}}/><p style={{fontSize:18,lineHeight:1.8,marginTop:24}}>{story.body}</p></article>}
