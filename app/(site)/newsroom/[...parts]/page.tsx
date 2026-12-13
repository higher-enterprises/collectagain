import Link from 'next/link';
import {notFound} from 'next/navigation';
import {cachedNews,cachedOriginals,news,originals} from '@/lib/news/queries';
import {categories,topics,type Filter} from '@/lib/news/types';
import {NewsArticleCard} from '@/components/newsroom/widgets';
import {NewsroomSearch} from '@/components/newsroom/search';
import s from '@/components/newsroom/newsroom.module.css';
export const dynamic="force-dynamic";
export default async function Page({params,searchParams}:{params:Promise<{parts:string[]}>;searchParams:Promise<{q?:string;from?:string;to?:string}>}){const {parts}=await params;const [kind,value]=parts;const sp=await searchParams;let title='',f:Filter={limit:60};if(kind==='story'){if(!/^\d+$/.test(value||''))notFound();const [x]=await originals({id:value,limit:1});if(!x)notFound();return <main className={s.root}><Link href="/newsroom">← Newsroom</Link><article className={s.detail}><h1>{x.title}</h1><p>{x.source} · {x.date?.slice(0,10)}</p>{x.image&&<img src={x.image} alt=""/>}<p>{x.description}</p><div style={{whiteSpace:'pre-wrap'}}>{x.body||''}</div></article></main>}
if(kind==='news'){
 if(parts.length!==2||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value||''))notFound();
 const [x]=await news({id:value,limit:1});
 if(!x||!x.externalHref)notFound();
 const category=categories.find(c=>c[0]===x.category);
 return <main className={s.root}><Link href="/newsroom">← Newsroom</Link><article className={s.detail}>
 {category&&<Link href={`/newsroom/category/${category[0]}`}><small>{category[1]}</small></Link>}
 <h1>{x.title}</h1><p>{x.source}{x.date?` · ${x.date.slice(0,10)}`:''}</p>
 {x.image&&<img src={x.image} alt=""/>}
 {x.body||x.description?<div style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',lineHeight:1.65,margin:'20px 0'}}>{x.body||x.description}</div>:<p>Read the original article at {x.source} for the full story.</p>}
 <div className={s.latest} style={{marginTop:24}}><h3>Continue to the original article</h3><p>You will be leaving Collect Again to read this article on {x.source}.</p><a className={s.button} href={x.externalHref} target="_blank" rel="noopener noreferrer">Read Full Article ↗</a><p><Link href="/newsroom">Return to Newsroom</Link></p></div>
 </article></main>
}
if(kind==='eras'){const current=Math.floor(new Date().getFullYear()/10)*10;const from=Number(sp.from)||1800,to=Number(sp.to)||current;return <main className={s.root}><NewsroomSearch/><h1>Browse by Era</h1><div className={s.six}>{Array.from({length:(current-1800)/10+1},(_,i)=>current-i*10).filter(y=>y>=from&&y<=to).map(y=><Link className={s.card} key={y} href={`/newsroom/era/${y}`}>{y}s</Link>)}</div><Link href="/newsroom/eras">View all eras</Link></main>}
if(kind==='category'){const c=categories.find(x=>x[0]===value);if(!c)notFound();title=c[1]+' News';f.category=value}else if(kind==='era'){const y=Number(value);if(!Number.isInteger(y)||y%10||y<1800||y>Math.floor(new Date().getFullYear()/10)*10)notFound();title=`${y}s News & Stories`;f.decade=y}else if(kind==='beyond'){const t=topics.find(x=>x[0]===value);if(!t)notFound();title=t[1];f.topic=value}else if(kind==='search'){title='Search News & Stories';f.query=typeof sp.q==='string'?sp.q.slice(0,100):''}else if(kind==='latest'){title='Latest News'}else if(kind==='stories'){title='Original Stories'}else notFound();const [a,b]=await Promise.all([kind==='beyond'||kind==='stories'?Promise.resolve([]):kind==='latest'?news(f):cachedNews(f),kind==='latest'?Promise.resolve([]):cachedOriginals(f)]);return <main className={s.root}><NewsroomSearch/><Link href="/newsroom">← Newsroom</Link><h1>{title}</h1><div className={s.six}>{[...a,...b].map(x=><NewsArticleCard key={`${x.source}-${x.id}`} item={x}/>)}</div>{!a.length&&!b.length&&<p>No published articles found.</p>}</main>}
