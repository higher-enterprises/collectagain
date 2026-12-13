import Link from 'next/link';
import {createClient} from '@supabase/supabase-js';
import s from '@/components/set-builder.module.css';

export const dynamic='force-dynamic';
type Entry={id:string;name:string;category:string;issue_year:number|null;manufacturer:string|null;brand:string|null;series:string|null;item_number:string|null;edition:string|null;image_url:string|null};
type Params=Record<string,string|string[]|undefined>;
export default async function CatalogPage({searchParams}:{searchParams:Promise<Params>}){
 const params=await searchParams;
 const value=(key:string)=>typeof params[key]==='string'?params[key].trim().slice(0,150):'';
 const era=value('era'),brand=value('brand'),manufacturer=value('manufacturer'),query=value('q');
 const offset=Math.min(100000,Math.max(0,Number.parseInt(value('offset'),10)||0));
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
   auth:{persistSession:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})},
 });
 const {data,error}=await db.rpc('ca_collectible_catalog',{
   p_query:query,p_decade:/^[12]\d{2}0$/.test(era)?Number(era):null,p_brand:brand||null,p_manufacturer:manufacturer||null,p_offset:offset,
 });
 const page=(start:number)=>'/catalog?'+new URLSearchParams({q:query,era,brand,manufacturer,offset:String(start)});
 return <main className={s.page}>
   <header><h1>Collectibles Catalog</h1><Link href="/my-collection/set-builder">Set Builder</Link></header>
   <form className={s.form}>
     <label>Collectible<input name="q" defaultValue={query} placeholder="Search name, number, or edition"/></label>
     <label>Decade<input name="era" defaultValue={era} inputMode="numeric" pattern="[12][0-9]{2}0" placeholder="1980"/></label>
     <label>Brand<input name="brand" defaultValue={brand}/></label>
     <label>Manufacturer<input name="manufacturer" defaultValue={manufacturer}/></label>
     <button>Search catalog</button>
   </form>
   {error?<p role="alert">The catalog is temporarily unavailable.</p>:!data?.length?<p>No catalog entries match.</p>:
   <div className={s.grid}>{(data as Entry[]).slice(0,40).map(item=><article key={item.id} className={s.card}>
     {item.image_url&&<figure><img src={item.image_url} alt="" loading="lazy"/><figcaption>Catalog image</figcaption></figure>}
     <h2>{item.name}</h2>
     <p>{[item.category,item.issue_year,item.series,item.item_number,item.edition].filter(Boolean).join(' · ')}</p>
     {item.brand&&<p><Link href={'/catalog?'+new URLSearchParams({brand:item.brand})}>{item.brand}</Link></p>}
     {item.manufacturer&&<p><Link href={'/catalog?'+new URLSearchParams({manufacturer:item.manufacturer})}>{item.manufacturer}</Link></p>}
   </article>)}</div>}
   <nav className={s.actions} aria-label="Catalog pages">
     {offset>0&&<Link href={page(Math.max(0,offset-40))}>Previous</Link>}
     {data?.length===41&&offset<100000&&<Link href={page(offset+40)}>Next</Link>}
   </nav>
 </main>;
}
