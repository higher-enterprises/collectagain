'use client';

import { useEffect, useRef } from 'react';
import { categories } from '@/lib/auctions/categories';
import CategoryTree from './category-tree';

interface AuctionCategoryFilterProps {
  category: string;
  subcategory: string;
}

export default function AuctionCategoryFilter({
  category,
  subcategory,
}: AuctionCategoryFilterProps) {
  const categoryInput = useRef<HTMLInputElement>(null);
  const subcategoryInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const form = categoryInput.current?.form;

    if (!form) {
      return;
    }

    function handleFilterChange(event: Event) {
      const target = event.target;

      if (
        (target instanceof HTMLSelectElement ||
          target instanceof HTMLInputElement) &&
        (target.name === 'era' || target.name === 'hours')
      ) {
        form?.requestSubmit();
      }
    }

    form.addEventListener('change', handleFilterChange);

    return () => {
      form.removeEventListener('change', handleFilterChange);
    };
  }, []);

  function selectCategory(parent: string, child: string) {
    const parentField = categoryInput.current;
    const childField = subcategoryInput.current;
    const form = parentField?.form;

    if (!parentField || !childField || !form) {
      return;
    }

    // Update the submitted values synchronously before navigation.
    parentField.value = parent === 'All' ? '' : parent;
    childField.value = child;
    form.requestSubmit();
  }

  return (
    <div>
      <input
        ref={categoryInput}
        type="hidden"
        name="category"
        defaultValue={category === 'All' ? '' : category}
      />

      <input
        ref={subcategoryInput}
        type="hidden"
        name="subcategory"
        defaultValue={subcategory}
      />

      <CategoryTree
        options={categories.map((entry) => entry[0])}
        category={category || 'All'}
        subcategory={subcategory}
        onSelect={selectCategory}
      />
    </div>
  );
}
