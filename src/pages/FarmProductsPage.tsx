import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, ShieldCheck, Wheat } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { validatePinCode } from '../lib/validation';

export interface FarmProductView {
  id: string;
  farmer_id: string;
  crop: string;
  available_qty: number;
  unit: 'kg' | 'bag';
  price_paise: number;
  bag_weight_kg: number | null;
  harvest_date: string;
  quality_note: string;
  cod_enabled: boolean;
  certified: boolean;
  farm_name: string;
  district: string;
}

export function computePricePerKgPaise(item: Pick<FarmProductView, 'unit' | 'price_paise' | 'bag_weight_kg'>): number {
  if (item.unit === 'bag' && item.bag_weight_kg && item.bag_weight_kg > 0) {
    return Math.round(item.price_paise / item.bag_weight_kg);
  }
  return item.price_paise;
}

export function FarmProductsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<FarmProductView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cropQuery, setCropQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);

  // Order modal state
  const [orderingItem, setOrderingItem] = useState<FarmProductView | null>(null);
  const [orderQty, setOrderQty] = useState('1');
  const [paymentMethod, setPaymentMethod] = useState<'ONLINE' | 'COD'>('ONLINE');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const loadFarmProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setItems([]);
      setLoading(false);
      return;
    }
    try {
      const { data, error: err } = await supabase
        .from('farm_products')
        .select(
          `
          id, farmer_id, crop, available_qty, unit, price_paise, bag_weight_kg, harvest_date, quality_note, cod_enabled, certification_document_id,
          farmer_profiles(farm_name, addresses(district))
        `,
        )
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (err) throw err;
      const mapped: FarmProductView[] = (data ?? []).map((row: Record<string, unknown>) => {
        const fp = row.farmer_profiles as { farm_name?: string; addresses?: { district?: string } | null } | null;
        return {
          id: row.id as string,
          farmer_id: row.farmer_id as string,
          crop: row.crop as string,
          available_qty: Number(row.available_qty),
          unit: row.unit as 'kg' | 'bag',
          price_paise: Number(row.price_paise),
          bag_weight_kg: row.bag_weight_kg ? Number(row.bag_weight_kg) : null,
          harvest_date: row.harvest_date as string,
          quality_note: (row.quality_note as string) || '',
          cod_enabled: Boolean(row.cod_enabled),
          certified: Boolean(row.certification_document_id),
          farm_name: fp?.farm_name || 'Verified Farmer',
          district: fp?.addresses?.district || 'Local District',
        };
      });
      setItems(mapped);
    } catch {
      setError('Could not load direct farm produce. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFarmProducts();
  }, [loadFarmProducts]);

  const filtered = useMemo(() => {
    const q = cropQuery.trim().toLowerCase();
    const d = districtFilter.trim().toLowerCase();
    return items
      .filter((i) => {
        if (q && !i.crop.toLowerCase().includes(q) && !i.farm_name.toLowerCase().includes(q)) return false;
        if (d && !i.district.toLowerCase().includes(d)) return false;
        return true;
      })
      .sort((a, b) => computePricePerKgPaise(a) - computePricePerKgPaise(b));
  }, [items, cropQuery, districtFilter]);

  const handlePlaceFarmOrder = async () => {
    if (!user) {
      navigate('/login', { state: { from: '/farm-products' } });
      return;
    }
    if (!orderingItem) return;
    const qtyNum = Number(orderQty);
    if (!qtyNum || qtyNum <= 0 || qtyNum > orderingItem.available_qty) {
      setOrderError(`Enter a quantity between 0.1 and ${orderingItem.available_qty} ${orderingItem.unit}.`);
      return;
    }

    setSubmitting(true);
    setOrderError(null);
    try {
      const { data: addr } = await supabase
        .from('addresses')
        .select('id')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();

      if (!addr?.id) {
        setOrderError('Please save a delivery address in Checkout or Profile before placing a farm order.');
        setSubmitting(false);
        return;
      }

      const { data: orderId, error: rpcErr } = await supabase.rpc('create_farm_order', {
        p_farm_product_id: orderingItem.id,
        p_quantity: qtyNum,
        p_address_id: addr.id,
        p_payment_method: paymentMethod,
      });
      if (rpcErr) throw rpcErr;
      setOrderingItem(null);
      navigate(`/orders/${orderId}`);
    } catch (e: unknown) {
      setOrderError(e instanceof Error ? e.message : 'Could not place farm order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-agri-text">Direct Farm Products</h1>
          <p className="text-sm text-agri-muted">Compare harvest batches by price per kg and order directly from verified farmers.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => setLocationDenied(true)}>
          <MapPin className="w-4 h-4" aria-hidden="true" />
          <span>Set District / PIN</span>
        </Button>
      </div>

      {locationDenied && (
        <AlertBanner
          tone="info"
          title="Manual Location Entry"
          message="Enter your district or 6-digit PIN code to filter nearby farmers (exact farm addresses remain private)."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label="District name"
                placeholder="District (e.g., Thanjavur)"
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="min-h-[44px] px-3 rounded-sm border border-agri-border-strong bg-agri-surface text-sm"
              />
              <input
                type="text"
                aria-label="6-digit PIN code"
                placeholder="PIN code"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError(e.target.value ? validatePinCode(e.target.value) : null);
                }}
                className="min-h-[44px] w-28 px-3 rounded-sm border border-agri-border-strong bg-agri-surface text-sm"
              />
              {pinError && <span className="text-xs font-semibold text-agri-error">{pinError}</span>}
            </div>
          }
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label="Search crop or farmer"
          value={cropQuery}
          onChange={(e) => setCropQuery(e.target.value)}
          placeholder="e.g., Ponni Rice, Turmeric..."
        />
        <Input
          label="Filter by district"
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          placeholder="e.g., Thanjavur, Erode..."
        />
      </div>

      {error && <AlertBanner tone="error" message={error} />}

      {loading ? (
        <div className="h-48 rounded-md bg-agri-surface-alt animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-md bg-agri-surface border border-agri-border text-center space-y-2">
          <Wheat className="w-10 h-10 text-agri-muted mx-auto" aria-hidden="true" />
          <p className="text-base font-bold">No farm produce listings found</p>
          <p className="text-sm text-agri-muted">Verified farmers will appear here as they publish harvest batches.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const perKg = computePricePerKgPaise(item);
            return (
              <article key={item.id} className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-agri-muted">{item.district} (approx.)</span>
                    {item.certified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-agri-primary text-white text-xs font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Verified Certified</span>
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-agri-text">{item.crop}</h2>
                  <Link to={`/farmers/${item.farmer_id}`} className="text-sm font-semibold text-agri-primary hover:underline block">
                    {item.farm_name}
                  </Link>

                  <div className="p-3 rounded-sm bg-agri-bg border border-agri-border space-y-1 text-sm">
                    <p className="font-bold text-agri-text">
                      {formatINR(perKg)} / kg{' '}
                      {item.unit === 'bag' && item.bag_weight_kg && (
                        <span className="text-xs font-normal text-agri-muted">
                          ({formatINR(item.price_paise)} per {item.bag_weight_kg} kg bag)
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-agri-muted">Harvest Date: {item.harvest_date}</p>
                    <p className="text-xs text-agri-muted">
                      Available: {item.available_qty} {item.unit}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <StatusBadge label={item.cod_enabled ? 'Online / COD' : 'Online Only'} tone="neutral" />
                  <Button
                    type="button"
                    variant="amber"
                    disabled={item.available_qty <= 0}
                    onClick={() => {
                      setOrderingItem(item);
                      setOrderQty('1');
                      setOrderError(null);
                    }}
                  >
                    Order Direct
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Farm Direct Order Modal */}
      {orderingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Place farm direct order">
          <div className="w-full max-w-md p-6 rounded-md bg-agri-surface border border-agri-border shadow-modal space-y-4">
            <h2 className="text-xl font-bold text-agri-text">Order {orderingItem.crop}</h2>
            <p className="text-sm text-agri-muted">
              From {orderingItem.farm_name}. The farmer will confirm availability before you pay.
            </p>
            {orderError && <AlertBanner tone="error" message={orderError} />}

            <Input
              label={`Quantity (${orderingItem.unit})`}
              type="number"
              step="0.1"
              min="0.1"
              max={orderingItem.available_qty}
              value={orderQty}
              onChange={(e) => setOrderQty(e.target.value)}
            />

            <div className="space-y-2">
              <p className="text-sm font-semibold">Payment Method</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="radio" checked={paymentMethod === 'ONLINE'} onChange={() => setPaymentMethod('ONLINE')} />
                <span>Pay Online after Farmer Confirms</span>
              </label>
              {orderingItem.cod_enabled && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" checked={paymentMethod === 'COD'} onChange={() => setPaymentMethod('COD')} />
                  <span>Cash on Delivery (COD)</span>
                </label>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setOrderingItem(null)}>
                Cancel
              </Button>
              <Button type="button" variant="primary" loading={submitting} loadingText="Sending..." onClick={handlePlaceFarmOrder}>
                Send Order
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
