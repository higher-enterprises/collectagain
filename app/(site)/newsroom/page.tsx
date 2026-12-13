import { Newspaper } from 'lucide-react';

import { cachedNews } from '@/lib/news/queries';
import { categories } from '@/lib/news/types';
import { FeaturedNewsGrid, CategoryNewsGrid } from '@/components/newsroom/widgets';
import { NewsroomSearch } from '@/components/newsroom/search';

import s from '@/components/newsroom/newsroom.module.css';
import hero from './newsroom-header.module.css';

export const dynamic = 'force-dynamic';

export default async function Newsroom() {
  const [featured, groups] = await Promise.all([
    cachedNews({ featured: true, limit: 12 }),
    Promise.all(
      categories.map(([category]) => cachedNews({ category, limit: 3 }, 1800))
    ),
  ]);

  return (
    <main className={s.root}>
      <section className={hero.compactHero} aria-labelledby="newsroom-heading">
        <div className={hero.compactCopy}>
          <span className={hero.compactEyebrow}>NEWSROOM</span>
          <h1 id="newsroom-heading">Stay connected to the world of collecting.</h1>
          <p>Discover the latest news, stories and developments across the collectibles community.</p>
        </div>
        <div className={hero.compactArt} aria-hidden="true">
          <div className={hero.compactOrbit} />
          <div className={hero.compactTile}>
            <Newspaper strokeWidth={1.7} />
          </div>
          <div className={hero.compactSmallTile}>
            <Newspaper strokeWidth={1.7} />
          </div>
        </div>
      </section>

      <NewsroomSearch showEras={false} />
      <FeaturedNewsGrid items={featured} />
      <CategoryNewsGrid items={groups} />
    </main>
  );
}
