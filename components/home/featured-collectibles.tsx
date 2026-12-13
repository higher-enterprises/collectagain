"use client";
import Link from 'next/link';
import s from './featured-collectibles.module.css';
import { featuredDemo } from './featured-demo-data';
export default function FeaturedCollectibles(){
 return <section aria-label="Featured collectibles" className={s.section}><div className={s.masonry}>{featuredDemo.map(({id,title,shape,intro})=><Link key={id} href={`/catalog/preview/${id}`} aria-label={`Read more about ${title}`} className={`${s.card} ${s[shape]} ${s[id]}`}><img src={`/images/home/featured-demo/${id}.webp`} alt="" loading="lazy"/><div className={s.reveal}><h3>{title}</h3><p>{intro} …</p><span>Read more →</span></div></Link>)}</div></section>;
}
