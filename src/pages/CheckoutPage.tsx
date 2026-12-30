import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../lib/format';
import { supabase } from '../lib/supabase';
import { validatePinCode } from '../lib/validation';
import { createSupplyCheckout, fetchCartItems } from '../services/ecommerce';
import type { Address } from '../types/auth';
import type { CartItemView } from '../types/ecommerce';

export function CheckoutPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<CartItemView[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'ONLINE' | 'COD'>('ONLINE');
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick address form
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [line, setLine] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');

  useEffect(() => {
    if (!user) return;
    Promise.all([
      fetchCartItems(user.id),
      supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false }),
    ])
      .then(([cartData, addrRes]) => {
        setItems(cartData);
        const addrs = (addrRes.data ?? []) as Address[];
        setAddresses(addrs);
        if (addrs.length > 0) setSelectedAddressId(addrs[0].id);
        else setShowNewAddress(true);
      })
      .finally(() => setLoading(false));
  }, [user]);

  const codEligible = useMemo(() => items.length > 0 && items.every((i) => i.product.cod_enabled), [items]);
  const totalPaise = useMemo(
    () => items.reduce((sum, item) => sum + item.product.price_paise * item.quantity, 0),
    [items],
  );

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const pinErr = validatePinCode(pinCode);
    if (pinErr || line.trim().length < 3 || !district.trim() || !stateName.trim()) {
      setError(pinErr || 'Enter complete address, district, state, and 6-digit PIN code.');
      return;
    }
    if (!user) return;
    const { data, error: insErr } = await supabase
      .from('addresses')
      .insert({
        user_id: user.id,
        label: 'Delivery',
        line: line.trim(),
        village_or_city: district.trim(),
        district: district.trim(),
        state: stateName.trim(),
        pin_code: pinCode.trim(),
        is_default: addresses.length === 0,
      })
      .select('*')
      .single();

    if (insErr || !data) {
      setError('Could not save address.');
      return;
    }
    const created = data as Address;
    setAddresses((prev) => [created, ...prev]);
    setSelectedAddressId(created.id);
    setShowNewAddress(false);
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      setError('Select or add a delivery address first.');
      return;
    }
    setPlacing(true);
    setError(null);
    try {
      const res = await createSupplyCheckout(selectedAddressId, paymentMethod, totalPaise);
      if (paymentMethod === 'ONLINE' && res.order_ids.length === 1) {
        navigate(`/payments/${res.order_ids[0]}/status?type=order`);
      } else if (res.order_ids.length === 1) {
        navigate(`/orders/${res.order_ids[0]}`);
      } else {
        navigate('/orders');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Checkout failed. Please review your cart and try again.';
      setError(msg.includes('PRICE_OR_STOCK_CHANGED') ? 'Prices or stock changed. Please review your cart.' : msg);
    } finally {
      setPlacing(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10" role="status">
        <div className="h-48 rounded-md bg-agri-surface-alt animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-agri-text">Checkout</h1>
      {error && <AlertBanner tone="error" message={error} />}

      {/* Step 1: Delivery Address */}
      <section className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">1. Delivery Address</h2>
          <button
            type="button"
            onClick={() => setShowNewAddress((v) => !v)}
            className="text-sm font-semibold text-agri-primary hover:underline py-1"
          >
            {showNewAddress ? 'Cancel' : '+ Add New Address'}
          </button>
        </div>

        {showNewAddress ? (
          <form onSubmit={handleSaveAddress} className="space-y-3">
            <Input label="Street / House / Landmark" required value={line} onChange={(e) => setLine(e.target.value)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="District" required value={district} onChange={(e) => setDistrict(e.target.value)} />
              <Input label="State" required value={stateName} onChange={(e) => setStateName(e.target.value)} />
            </div>
            <Input label="6-digit PIN code" required value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
            <Button type="submit" variant="outline">
              Save Address
            </Button>
          </form>
        ) : (
          <div className="space-y-2">
            {addresses.map((addr) => (
              <label
                key={addr.id}
                className={`flex items-start gap-3 p-3 rounded-sm border cursor-pointer ${
                  selectedAddressId === addr.id ? 'border-agri-primary bg-agri-primary-tint/40' : 'border-agri-border'
                }`}
              >
                <input
                  type="radio"
                  name="address"
                  checked={selectedAddressId === addr.id}
                  onChange={() => setSelectedAddressId(addr.id)}
                  className="mt-1 w-5 h-5 accent-agri-primary"
                />
                <span className="text-sm">
                  <strong className="block">{addr.label}</strong>
                  {addr.line}, {addr.district}, {addr.state} — {addr.pin_code}
                </span>
              </label>
            ))}
          </div>
        )}
      </section>

      {/* Step 2: Payment Method */}
      <section className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-3">
        <h2 className="text-lg font-bold">2. Payment Method</h2>
        <label className="tap-target flex items-center gap-3 p-3 rounded-sm border border-agri-border cursor-pointer">
          <input
            type="radio"
            name="paymethod"
            checked={paymentMethod === 'ONLINE'}
            onChange={() => setPaymentMethod('ONLINE')}
            className="w-5 h-5 accent-agri-primary"
          />
          <span className="text-sm font-semibold">Pay Online (UPI / Card / NetBanking via Razorpay)</span>
        </label>

        {codEligible ? (
          <label className="tap-target flex items-center gap-3 p-3 rounded-sm border border-agri-border cursor-pointer">
            <input
              type="radio"
              name="paymethod"
              checked={paymentMethod === 'COD'}
              onChange={() => setPaymentMethod('COD')}
              className="w-5 h-5 accent-agri-primary"
            />
            <span className="text-sm font-semibold">Cash on Delivery (COD)</span>
          </label>
        ) : (
          <p className="text-xs text-agri-muted">Cash on Delivery is unavailable for one or more items in your cart.</p>
        )}
      </section>

      {/* Step 3: Summary */}
      <section className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-agri-muted">{items.length} item(s) · Server-verified total</p>
          <p className="text-2xl font-bold text-agri-text">{formatINR(totalPaise)}</p>
        </div>
        <Button type="button" variant="primary" loading={placing} loadingText="Placing order..." onClick={handlePlaceOrder}>
          Place Order
        </Button>
      </section>
    </div>
  );
}
