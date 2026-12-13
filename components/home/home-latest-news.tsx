
import { Newspaper } from "lucide-react";
import Link from 'next/link';
import { categories } from '@/lib/news/types';
import { homeLatestNews } from '@/lib/news/home-latest';
import styles from './home-news.module.css';
export default async function HomeLatestNews(){
  try {
    const rows = await homeLatestNews();
    const byCategory = new Map(rows.map(row=>[row.category_slug,row]));
    return <section className={styles.section} aria-labelledby="home-news-title">
      <div className={styles.heading}><h2 id="home-news-title">
  <Newspaper aria-hidden="true" />
  <span>Latest from the Newsroom</span>
</h2><Link href="/newsroom">View all news →</Link></div>
      <div className={styles.grid}>{categories.map(([slug,label])=>{
        const row=byCategory.get(slug); if(!row)return null;
        const href=`/newsroom/news/${row.id}`;
        return <article className={styles.article} key={slug}>
          <div className={styles.copy}><Link className={styles.category} href={`/newsroom/category/${slug}`}>{label}</Link><Link className={styles.title} href={href}>{row.title}</Link><small>{row.publisher} · <time dateTime={row.published_at}>{row.published_at.slice(0,10)}</time></small></div>
        </article>;
      })}</div>
    </section>;
  } catch(error){console.error('[Home latest news]',error);return null;}
}
