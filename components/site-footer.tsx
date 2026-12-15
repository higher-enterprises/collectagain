import Link from 'next/link';

import styles from './site-footer.module.css';

const footerSections = [
  {
    title: 'Explore',
    links: [
      { label: 'Discover', href: '/' },
      { label: 'Community', href: '/community' },
      { label: 'Tradespace', href: '/tradespace' },
      { label: 'Marketplace', href: '/marketplace' },
      { label: 'Auctions', href: '/auctions' },
      { label: 'Pros', href: '/pros' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'About Collect Again', href: '/#about-collect-again' },
      { label: 'Catalog', href: '/catalog' },
      { label: 'Newsroom', href: '/newsroom' },
    ],
  },
  {
    title: 'For Sellers & Pros',
    links: [
      { label: 'Become a Pro', href: '/pros/join' },
      { label: 'My businesses', href: '/pros/my-businesses' },
    ],
  },
  {
    title: 'Our Community',
    links: [
      { label: 'Collectors', href: '/community/collectors' },
      { label: 'Clubs', href: '/community/clubs' },
      { label: 'Discussions', href: '/community/discussions' },
    ],
  },
];

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div>
        <Link className="logo" href="/home">
          collect
          <br />
          again<span>.</span>
        </Link>

        <p>connect. collect. rediscover.</p>
      </div>

      {footerSections.map((section) => (
        <div key={section.title}>
          <b>{section.title}</b>

          {section.links.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </div>
      ))}

      <small>
        © {new Date().getFullYear()} Collect Again.
        All rights reserved.
      </small>
    </footer>
  );
}