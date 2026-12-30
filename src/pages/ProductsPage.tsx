import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Filter, PackageOpen, Search, X } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatINR } from '../lib/format';
import { fetchCategories, fetchProducts } from '../services/ecommerce';
import type { Category, Product } from '../types/ecommerce';

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(searchParams.get('cat') || 'all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([fetchProducts(), fetchCategories('supply')]);
      setProducts(prods);
      setCategories(cats);
    } catch {
      setError('Could not load agricultural products. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.category_id !== selectedCategory) return false;
      if (inStockOnly && p.available_qty <= 0) return false;
      if (q && !p.title.toLowerCase().includes(q) && !(p.seller_name || '').toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.price_paise - b.price_paise);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.price_paise - a.price_paise);
    return list;
  }, [products, query, selectedCategory, inStockOnly, sortBy]);

  const clearFilters = () => {
    setQuery('');
    setSelectedCategory('all');
    setInStockOnly(false);
    setSearchParams({});
  };

  const filterPanel = (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wide text-agri-muted">Category</h2>
        <div className="mt-2 space-y-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`tap-target w-full text-left px-3 py-2 rounded-sm text-sm font-medium ${
              selectedCategory === 'all' ? 'bg-agri-primary-tint text-agri-primary font-bold' : 'hover:bg-agri-surface-alt'
            }`}
          >
            All categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`tap-target w-full text-left px-3 py-2 rounded-sm text-sm font-medium ${
                selectedCategory === cat.id ? 'bg-agri-primary-tint text-agri-primary font-bold' : 'hover:bg-agri-surface-alt'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="tap-target flex items-center gap-2.5 cursor-pointer text-sm font-medium">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="w-5 h-5 accent-agri-primary"
          />
          <span>In stock only</span>
        </label>
      </div>

      <Button type="button" variant="outline" fullWidth onClick={clearFilters}>
        Clear all filters
      </Button>
    </div>
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-agri-text">Agricultural Products</h1>
          <p className="text-sm text-agri-muted">Seeds, fertilizers, tools, and verified farm supplies.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <label htmlFor="catalog-search" className="sr-only">
              Search products
            </label>
            <input
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products or seller..."
              className="min-h-[48px] w-full pl-3 pr-10 rounded-sm border border-agri-border-strong bg-agri-surface text-base"
            />
            <Search className="w-5 h-5 text-agri-muted absolute right-3 top-3.5" aria-hidden="true" />
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden tap-target inline-flex items-center gap-2 px-4 py-2.5 rounded-sm border border-agri-border-strong bg-agri-surface font-semibold text-sm"
          >
            <Filter className="w-4 h-4" aria-hidden="true" />
            <span>Filters</span>
          </button>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'price_asc' | 'price_desc')}
            className="min-h-[48px] px-3 rounded-sm border border-agri-border-strong bg-agri-surface text-sm font-medium"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {error && (
        <AlertBanner
          tone="error"
          message={error}
          action={
            <Button type="button" variant="outline" onClick={loadData}>
              Try Again
            </Button>
          }
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        <aside className="hidden lg:block p-5 rounded-md bg-agri-surface border border-agri-border h-fit">
          {filterPanel}
        </aside>

        <section aria-live="polite">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" role="status">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-56 rounded-md bg-agri-surface-alt animate-pulse border border-agri-border" />
              ))}
              <span className="sr-only">Loading products...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 rounded-md bg-agri-surface border border-agri-border text-center space-y-3">
              <PackageOpen className="w-10 h-10 text-agri-muted mx-auto" aria-hidden="true" />
              <h2 className="text-lg font-bold text-agri-text">No matching products found</h2>
              <p className="text-sm text-agri-muted">
                {products.length === 0
                  ? 'No verified seller listings are published yet.'
                  : 'Try clearing your search or category filters.'}
              </p>
              {(query || selectedCategory !== 'all' || inStockOnly) && (
                <Button type="button" variant="primary" onClick={clearFilters}>
                  Clear all filters
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((product) => (
                <article
                  key={product.id}
                  className="flex flex-col justify-between p-4 rounded-md bg-agri-surface border border-agri-border shadow-card"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-agri-muted truncate">
                        {product.category_name || 'Farm Supply'}
                      </span>
                      {product.available_qty <= 0 ? (
                        <StatusBadge label="Out of Stock" tone="error" />
                      ) : (
                        <StatusBadge label="In Stock" tone="success" />
                      )}
                    </div>

                    <h2 className="text-base font-bold text-agri-text line-clamp-2" title={product.title}>
                      {product.title}
                    </h2>

                    <p className="text-xs text-agri-muted truncate">Seller: {product.seller_name || 'Verified Seller'}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-agri-border flex items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-bold text-agri-text">{formatINR(product.price_paise)}</p>
                      <p className="text-xs text-agri-muted">per {product.unit}</p>
                    </div>
                    <Link
                      to={`/products/${product.id}`}
                      className="tap-target inline-flex items-center justify-center px-4 py-2 rounded-md bg-agri-primary text-white text-sm font-semibold hover:bg-agri-primary-hover"
                    >
                      View
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Mobile Filter Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end lg:hidden" role="dialog" aria-modal="true" aria-label="Filter products">
          <div className="w-full bg-agri-surface rounded-t-lg p-5 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Filters</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
                className="tap-target inline-flex items-center justify-center rounded-sm"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            {filterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
