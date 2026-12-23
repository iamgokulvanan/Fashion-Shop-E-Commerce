import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type { PaginationMeta, Product } from '../types';
import { formatINR } from '../types';
import { ProductCard } from './ProductCard';

const SIZE_OPTIONS = ['', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'UK 7', 'UK 8', 'UK 9', 'One Size'];
const CATEGORY_TABS = [
  { slug: 'all', label: 'All' },
  { slug: 'men', label: 'Men' },
  { slug: 'women', label: 'Women' },
  { slug: 'kids', label: 'Kids' },
  { slug: 'shoes', label: 'Shoes' },
  { slug: 'bags', label: 'Bags' },
  { slug: 'watches', label: 'Watches' },
  { slug: 'accessories', label: 'Accessories' },
  { slug: 'hats', label: 'Hats' },
];

export function ShopView() {
  const { selectedCategory, searchQuery, offersOnly, navigateToShop } = useStore();

  const [size, setSize] = useState('');
  const [maxPrice, setMaxPrice] = useState(5000);
  const [sort, setSort] = useState('featured');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<Product[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, limit: 12, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPage(1);
  }, [selectedCategory, searchQuery, offersOnly, size, maxPrice, sort]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getProducts({
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        search: searchQuery || undefined,
        offers: offersOnly || undefined,
        size: size || undefined,
        maxPrice: maxPrice < 5000 ? maxPrice : undefined,
        sort: sort !== 'featured' ? sort : undefined,
        page,
        limit: 12,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.data || []);
        if (res.meta) setMeta(res.meta);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCategory, searchQuery, offersOnly, size, maxPrice, sort, page]);

  const activeCategoryLabel = offersOnly
    ? 'Exclusive Offers'
    : CATEGORY_TABS.find((c) => c.slug === selectedCategory)?.label || 'All Products';

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <p className="text-xs font-medium text-stone-500">
            FashionHub Collection · {meta.total} item(s)
          </p>
          <h1 className="font-display text-[32px] font-bold text-[#191716] mt-1">
            {searchQuery ? `Results for "${searchQuery}"` : activeCategoryLabel}
          </h1>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <label className="text-xs font-medium text-stone-600 flex items-center gap-2">
            <span>Sort</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-9 px-3 rounded-lg border border-stone-300 bg-white text-sm text-[#191716] focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
              <option value="newest">Newest</option>
            </select>
          </label>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-100">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CATEGORY_TABS.map((cat) => {
            const active = selectedCategory === cat.slug && !offersOnly;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => navigateToShop({ category: cat.slug, search: searchQuery, offers: false })}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#191716] text-white'
                    : 'bg-[#f5f2ee] text-stone-700 hover:bg-[#ebe4da]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => navigateToShop({ category: 'all', offers: !offersOnly, search: searchQuery })}
            className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              offersOnly
                ? 'bg-[#b98a4b] text-white'
                : 'bg-[#f5f2ee] text-stone-700 hover:bg-[#ebe4da]'
            }`}
          >
            Offers
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2 text-stone-600">
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <label htmlFor="size-filter">Size</label>
            <select
              id="size-filter"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-stone-300 bg-white text-xs text-[#191716]"
            >
              {SIZE_OPTIONS.map((opt) => (
                <option key={opt || 'any'} value={opt}>
                  {opt || 'Any'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-stone-600">
            <label htmlFor="price-filter" className="tabular-nums">
              Max: <strong className="text-[#191716]">{formatINR(maxPrice)}</strong>
            </label>
            <input
              id="price-filter"
              type="range"
              min={500}
              max={5000}
              step={250}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-28 accent-[#b98a4b]"
            />
          </div>

          {(size || maxPrice < 5000 || searchQuery || offersOnly || selectedCategory !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSize('');
                setMaxPrice(5000);
                setSort('featured');
                navigateToShop({ category: 'all', search: '', offers: false });
              }}
              className="inline-flex items-center gap-1 text-[#9c7138] font-medium hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-stone-500">Loading products...</div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center space-y-3">
          <p className="font-display text-xl font-bold text-[#191716]">No matching products found</p>
          <p className="text-sm text-stone-500">Try clearing a filter or broadening your search.</p>
          <button
            type="button"
            onClick={() => {
              setSize('');
              setMaxPrice(5000);
              navigateToShop({ category: 'all', search: '', offers: false });
            }}
            className="mt-2 px-5 py-2 rounded-full bg-[#191716] text-white text-sm font-semibold"
          >
            Show All Products
          </button>
        </div>
      ) : (
        <>
          <div className="pt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            {items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {meta.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              {Array.from({ length: meta.totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`w-9 h-9 rounded-full text-sm font-semibold tabular-nums transition-colors ${
                    p === meta.page
                      ? 'bg-[#191716] text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
