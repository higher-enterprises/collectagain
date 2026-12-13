'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from './home-hero.module.css';

// Add approved artwork here only after its layout has been verified.
const HEROES = [
  { id: 'signed-baseball', desktop: '/images/home/nostalgia/clean-baseball.webp', mobile: '/images/home/nostalgia/clean-baseball.webp', alt: 'An older collector remembers his childhood, both holding the same autographed baseball.' },
] as const;

export default function HomeHero() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    setIndex(Math.floor(Math.random() * HEROES.length));
  }, []);
  const hero = HEROES[index] ?? HEROES[0];
  return <section className={styles.hero} aria-label="The Collectibles Community">
    <picture className={styles.artwork}>
      <source media="(max-width: 760px)" srcSet={hero.mobile}/>
      <img src={hero.desktop} alt={hero.alt} width={1794} height={832} fetchPriority="high"/>
    </picture>
    <div className={styles.copy}>
      <span className={styles.eyebrow}>THE COLLECTIBLES COMMUNITY</span>
      <h1>connect<span>.</span> collect<span>.</span><br/>rediscover<span>.</span></h1>
      <p>A community for collectors, dealers, and enthusiasts of all kinds — where the past, present, and next generation of collecting come together.</p>
      <Link className={styles.cta} href="/register">Join the Community →</Link>
    </div>
  </section>;
}
