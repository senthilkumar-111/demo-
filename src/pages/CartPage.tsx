import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../lib/format';
import { supabase } from '../lib/supabase';
import { fetchCartItems } from '../services/ecommerce';
import type { CartItemView } from '../types/ecommerce';

export function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<CartItemView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [changesConfirmed, setChangesConfirmed] = useState(false);

  const loadCart = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCartItems(user.id);
      setItems(data);
    } catch {
      setError('Could not load your cart. Try again.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const hasChanges = useMemo(
    () =>
      items.some(
        (item) =>
          item.added_price_paise !== item.product.price_paise ||
          item.quantity > item.product.available_qty ||
          !item.product.is_active,
      ),
    [items],
  );

  const groupedBySeller = useMemo(() => {
    const map = new Map<string, { sellerName: string; items: CartItemView[] }>();
    for (const item of items) {
      const key = item.product.seller_id;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(key, { sellerName: item.product.seller_name || 'Verified Seller', items: [item] });
      }
    }
    return Array.from(map.values());
  }, [items]);

  const totalPaise = useMemo(
    () => items.reduce((sum, item) => sum + item.product.price_paise * item.quantity, 0),
    [items],
  );

  const updateQty = async (itemId: string, nextQty: number) => {
    if (nextQty <= 0) return;
    await supabase.from('cart_items').update({ quantity: nextQty }).eq('id', itemId);
    loadCart();
  };

  const removeItem = async (itemId: string) => {
    await supabase.from('cart_items').delete().eq('id', itemId);
    loadCart();
  };

  const confirmUpdatedPrices = async () => {
    for (const item of items) {
      if (item.added_price_paise !== item.product.price_paise) {
        await supabase.from('cart_items').update({ added_price_paise: item.product.price_paise }).eq('id', item.id);
      }
    }
    setChangesConfirmed(true);
    loadCart();
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10" role="status">
        <div className="h-48 rounded-md bg-agri-surface-alt animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-agri-text">Shopping Cart</h1>

      {error && <AlertBanner tone="error" message={error} />}

      {hasChanges && !changesConfirmed && (
        <AlertBanner
          tone="warning"
          title="Price or stock changed"
          message="Some items in your cart changed in price or available quantity. Please confirm before checkout."
          action={
            <Button type="button" variant="primary" onClick={confirmUpdatedPrices}>
              Confirm Updated Cart
            </Button>
          }
        />
      )}

      {items.length === 0 ? (
        <div className="p-8 rounded-md bg-agri-surface border border-agri-border text-center space-y-3">
          <p className="text-base font-semibold text-agri-text">Your cart is empty.</p>
          <Link
            to="/products"
            className="tap-target inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-agri-primary text-white font-semibold"
          >
            Shop Agricultural Products
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedBySeller.map((group) => (
            <section
              key={group.sellerName}
              className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4"
            >
              <h2 className="text-base font-bold text-agri-text border-b border-agri-border pb-2">
                Seller: {group.sellerName}
              </h2>

              {group.items.map((item) => {
                const priceChanged = item.added_price_paise !== item.product.price_paise;
                const stockShort = item.quantity > item.product.available_qty;
                return (
                  <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
                    <div className="space-y-1">
                      <Link to={`/products/${item.product_id}`} className="font-bold text-agri-text hover:underline">
                        {item.product.title}
                      </Link>
                      <p className="text-sm text-agri-muted">
                        {formatINR(item.product.price_paise)} / {item.product.unit}
                      </p>
                      {priceChanged && (
                        <StatusBadge
                          label={`Price updated from ${formatINR(item.added_price_paise)}`}
                          tone="warning"
                        />
                      )}
                      {stockShort && (
                        <StatusBadge
                          label={`Only ${item.product.available_qty} left in stock`}
                          tone="error"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.quantity - 1)}
                        aria-label={`Decrease quantity for ${item.product.title}`}
                        className="tap-target px-3 rounded-sm border border-agri-border-strong font-bold"
                      >
                        -
                      </button>
                      <span className="min-w-[28px] text-center font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.quantity + 1)}
                        aria-label={`Increase quantity for ${item.product.title}`}
                        className="tap-target px-3 rounded-sm border border-agri-border-strong font-bold"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.product.title}`}
                        className="tap-target inline-flex items-center justify-center px-2.5 rounded-sm text-agri-error hover:bg-agri-error-bg"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          ))}

          <div className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm text-agri-muted">Estimated Total (recalculated at checkout)</p>
              <p className="text-2xl font-bold text-agri-text">{formatINR(totalPaise)}</p>
            </div>
            <Button
              type="button"
              variant="primary"
              disabled={hasChanges && !changesConfirmed}
              onClick={() => navigate('/checkout')}
            >
              Proceed to Checkout
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
