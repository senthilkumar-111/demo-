import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../lib/format';
import { supabase } from '../lib/supabase';
import { addToCart } from '../services/ecommerce';
import type { Product } from '../types/ecommerce';

interface WishlistRow {
  id: string;
  product: Product;
}

export function WishlistPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<WishlistRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const loadWishlist = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('wishlist_items')
      .select(
        `
        id,
        products(
          id, seller_id, category_id, title, description, unit, price_paise, cod_enabled, is_active,
          inventory(available_qty)
        )
      `,
      )
      .eq('user_id', user.id);

    const mapped: WishlistRow[] = (data ?? []).map((row: Record<string, unknown>) => {
      const p = row.products as Record<string, unknown>;
      const inv = p.inventory as { available_qty: number } | null;
      return {
        id: row.id as string,
        product: {
          id: p.id as string,
          seller_id: p.seller_id as string,
          category_id: p.category_id as string,
          title: p.title as string,
          description: (p.description as string) || '',
          unit: p.unit as string,
          price_paise: p.price_paise as number,
          cod_enabled: Boolean(p.cod_enabled),
          is_active: Boolean(p.is_active),
          available_qty: inv?.available_qty ?? 0,
        },
      };
    });
    setItems(mapped);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const moveToCart = async (row: WishlistRow) => {
    if (!user) return;
    await addToCart(user.id, row.product, 1);
    await supabase.from('wishlist_items').delete().eq('id', row.id);
    setNotice(`Moved "${row.product.title}" to your cart.`);
    loadWishlist();
  };

  const remove = async (id: string) => {
    await supabase.from('wishlist_items').delete().eq('id', id);
    loadWishlist();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-agri-text">Saved Wishlist</h1>
      {notice && <AlertBanner tone="success" message={notice} />}

      {loading ? (
        <div className="h-40 rounded-md bg-agri-surface-alt animate-pulse" />
      ) : items.length === 0 ? (
        <div className="p-8 rounded-md bg-agri-surface border border-agri-border text-center space-y-3">
          <p className="text-base font-semibold">No saved items yet.</p>
          <Link to="/products" className="text-sm font-semibold text-agri-primary hover:underline">
            Browse Agricultural Products →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((row) => {
            const unavailable = !row.product.is_active || row.product.available_qty <= 0;
            return (
              <div
                key={row.id}
                className="p-4 rounded-md bg-agri-surface border border-agri-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <Link to={`/products/${row.product.id}`} className="font-bold text-agri-text hover:underline">
                    {row.product.title}
                  </Link>
                  <p className="text-sm text-agri-muted">
                    {formatINR(row.product.price_paise)} / {row.product.unit}
                  </p>
                  {unavailable && <StatusBadge label="Unavailable / Out of Stock" tone="error" />}
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="primary" disabled={unavailable} onClick={() => moveToCart(row)}>
                    Move to Cart
                  </Button>
                  <button
                    type="button"
                    onClick={() => remove(row.id)}
                    aria-label={`Remove ${row.product.title}`}
                    className="tap-target px-3 rounded-sm text-agri-error hover:bg-agri-error-bg"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
