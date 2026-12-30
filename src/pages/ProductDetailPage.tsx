import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Heart, ShoppingCart } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../lib/format';
import { supabase } from '../lib/supabase';
import { addToCart, fetchProductById } from '../services/ecommerce';
import type { Product } from '../types/ecommerce';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetchProductById(id)
      .then((p) => setProduct(p))
      .catch(() => setMessage({ tone: 'error', text: 'Could not load product details.' }))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAddToCart = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/products/${id}` } });
      return;
    }
    if (!product) return;
    setSaving(true);
    setMessage(null);
    try {
      await addToCart(user.id, product, qty);
      setMessage({ tone: 'success', text: `Added ${qty} × ${product.title} to your cart.` });
    } catch {
      setMessage({ tone: 'error', text: 'Could not add item to cart. Try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/products/${id}` } });
      return;
    }
    if (!product) return;
    const { error } = await supabase
      .from('wishlist_items')
      .upsert({ user_id: user.id, product_id: product.id }, { onConflict: 'user_id,product_id' });
    if (error) {
      setMessage({ tone: 'error', text: 'Could not save to wishlist.' });
    } else {
      setMessage({ tone: 'success', text: 'Saved to your wishlist.' });
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10" role="status">
        <div className="h-64 rounded-md bg-agri-surface-alt animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
        <AlertBanner tone="error" message="Product not found or no longer available." />
        <Link to="/products" className="text-sm font-semibold text-agri-primary hover:underline">
          ← Back to Agricultural Products
        </Link>
      </div>
    );
  }

  const outOfStock = product.available_qty <= 0;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <Link to="/products" className="inline-block text-sm font-semibold text-agri-primary hover:underline py-1">
        ← Back to Products
      </Link>

      {message && <AlertBanner tone={message.tone} message={message.text} />}

      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-agri-muted">{product.category_name || 'Agricultural Supply'}</span>
          {outOfStock ? <StatusBadge label="Out of Stock" tone="error" /> : <StatusBadge label={`${product.available_qty} available`} tone="success" />}
        </div>

        <h1 className="text-2xl font-bold text-agri-text break-words">{product.title}</h1>
        <p className="text-sm text-agri-muted">Sold by: {product.seller_name || 'Verified Seller'}</p>

        <div className="p-4 rounded-sm bg-agri-bg border border-agri-border">
          <p className="text-2xl font-bold text-agri-text">
            {formatINR(product.price_paise)} <span className="text-sm font-normal text-agri-muted">/ {product.unit}</span>
          </p>
          <p className="text-xs text-agri-muted mt-1">
            {product.cod_enabled ? 'Cash on Delivery & Online Payment available' : 'Online Payment only'}
          </p>
        </div>

        {product.description && <p className="text-base text-agri-text whitespace-pre-line">{product.description}</p>}

        {!outOfStock && (
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold">Quantity:</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              aria-label="Decrease quantity"
              className="tap-target px-3 rounded-sm border border-agri-border-strong font-bold"
            >
              -
            </button>
            <span className="min-w-[32px] text-center font-bold">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(product.available_qty, q + 1))}
              aria-label="Increase quantity"
              className="tap-target px-3 rounded-sm border border-agri-border-strong font-bold"
            >
              +
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Button
            type="button"
            variant="primary"
            disabled={outOfStock}
            loading={saving}
            loadingText="Adding..."
            onClick={handleAddToCart}
          >
            <ShoppingCart className="w-5 h-5" aria-hidden="true" />
            <span>{outOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
          </Button>
          <Button type="button" variant="outline" onClick={handleWishlist}>
            <Heart className="w-5 h-5" aria-hidden="true" />
            <span>Save to Wishlist</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
