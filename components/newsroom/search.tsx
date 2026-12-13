import Link from 'next/link';

import s from './newsroom.module.css';

interface NewsroomSearchProps {
  showEras?: boolean;
}

export function NewsroomSearch({ showEras = true }: NewsroomSearchProps = {}) {
  const year = new Date().getFullYear();
  const decade = Math.floor(year / 10);

  return (
    <>
      {showEras && (
        <nav className={s.rail}>
          <Link href="/newsroom">All eras</Link>
          {Array.from({ length: decade - 179 }, (_, i) => decade * 10 - i * 10).map((y) => (
            <Link key={y} href={`/newsroom/era/${y}`}>
              <strong>{y}s</strong>
              <small>{y}–{Math.min(y + 9, year)}</small>
            </Link>
          ))}
        </nav>
      )}
      <form className={s.search} action="/newsroom/search">
        <input
          name="q"
          aria-label="Search news"
          placeholder="Search news, stories, collectibles, or topics…"
        />
        <button>Search</button>
      </form>
    </>
  );
}
