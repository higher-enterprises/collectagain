"use client";

import { History } from "lucide-react";
import { useRef } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import s from './era-carousel.module.css';
export default function EraCarousel() {
 const rail = useRef<HTMLDivElement>(null);
 const latest = Math.floor(new Date().getFullYear()/10)*10;
 const decades = Array.from({length:(latest-1800)/10+1},(_,i)=>latest-i*10);
 const move = (direction:number) => rail.current?.scrollBy({left:direction*rail.current.clientWidth,behavior:'smooth'});
 return <section className={s.section} aria-label="Browse by Era">
 <h2>
  <History aria-hidden="true" />
  <span>Browse by Era</span>
</h2>
 <div className={s.row}><button type="button" className={s.arrow} aria-label="Previous eras" onClick={()=>move(-1)}><ChevronLeft size={20}/></button>
 <div className={s.rail} ref={rail}>{decades.map(d=><Link className={s.card} key={d} href={`/era/${d}s`}><img src={`/images/home/eras/${Math.min(d,2020)}.webp`} alt="" loading="lazy"/><span>{d}s</span></Link>)}</div>
 <button type="button" className={s.arrow} aria-label="Next eras" onClick={()=>move(1)}><ChevronRight size={20}/></button></div></section>;
}
