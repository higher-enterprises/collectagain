'use client';

import Link from 'next/link';

import { useFilters } from '@/components/section-shell';

import type { MarketplaceProduct } from '@/lib/shopify/types';

import styles from './home-redesign.module.css';

interface HomeSearchResultsGridProps {
  inventory: MarketplaceProduct[];
  failed: boolean;
}

export default function HomeSearchResultsGrid({
  inventory,
  failed,
}: HomeSearchResultsGridProps) {
  const { query, reset } = useFilters();

  const term = query.trim().toLowerCase();

  const products = inventory.filter((product) => {
    if (!product.available) {
      return false;
    }

    const searchableText = [
      product.searchText,
      product.name,
      product.category,
      product.seller,
    ]
      .join(' ')
      .toLowerCase();

    return searchableText.includes(term);
  });

  if (!term) {
    return null;
  }

  return (
    <section
      id="home-results"
      className={styles.section}
    >
      <div className={styles.heading}>
        <h2>Search results</h2>

        <button onClick={() => reset()}>
          Clear filters
        </button>
      </div>

      <div className={styles.products}>
        {products.map((product) => {
          const href =
            product.href ??
            (
              product.handle
                ? `/marketplace/${encodeURIComponent(product.handle)}`
                : '/marketplace'
            );

          const price = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: product.currency,
          }).format(product.price);

          return (
            <article key={product.id}>
              <Link href={href}>
                <div className={styles.photo}>
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                    />
                  ) : (
                    <span>No image available</span>
                  )}
                </div>

                <h3>{product.name}</h3>
              </Link>

              <strong>{price}</strong>

              {product.seller && (
                <small>{product.seller}</small>
              )}
            </article>
          );
        })}
      </div>

      {products.length === 0 && (
        <p>
          {failed
            ? 'Marketplace inventory is temporarily unavailable.'
            : 'No matching collectibles.'}
        </p>
      )}
    </section>
  );
}