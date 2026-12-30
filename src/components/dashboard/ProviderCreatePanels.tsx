import React, { useEffect, useState } from 'react';
import { AlertBanner } from '../ui/AlertBanner';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

export function SellerCreateProductPanel({ userId, onCreated }: { userId: string; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [unit, setUnit] = useState('50 kg bag');
  const [priceRs, setPriceRs] = useState('');
  const [qty, setQty] = useState('10');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from('categories')
      .select('id, name')
      .eq('module', 'supply')
      .eq('is_active', true)
      .then(({ data }) => {
        const rows = (data ?? []) as Array<{ id: string; name: string }>;
        setCategories(rows);
        if (rows[0]) setCategoryId(rows[0].id);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const pricePaise = Math.round(Number(priceRs) * 100);
    if (title.trim().length < 3 || !pricePaise || pricePaise <= 0 || Number(qty) < 0) {
      setMsg('Enter valid title (3+ chars), positive price, and non-negative stock.');
      return;
    }
    setSaving(true);
    try {
      const { data: seller } = await supabase.from('seller_profiles').select('id').eq('user_id', userId).single();
      if (!seller?.id) throw new Error('Seller profile not found.');

      const { data: prod, error: prodErr } = await supabase
        .from('products')
        .insert({
          seller_id: seller.id,
          category_id: categoryId,
          title: title.trim(),
          unit: unit.trim(),
          price_paise: pricePaise,
          cod_enabled: true,
          is_active: true,
        })
        .select('id')
        .single();
      if (prodErr) throw prodErr;

      await supabase.from('inventory').insert({ product_id: prod.id, available_qty: Number(qty), reserved_qty: 0 });
      setTitle('');
      setPriceRs('');
      setMsg('Product published successfully.');
      onCreated();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Could not publish product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
      <h2 className="text-lg font-bold text-agri-text">Add Supply Product</h2>
      {msg && <AlertBanner tone="info" message={msg} />}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input label="Product title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-agri-text">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="min-h-[48px] px-3 rounded-sm border border-agri-border-strong bg-agri-surface text-base"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <Input label="Selling unit" required value={unit} onChange={(e) => setUnit(e.target.value)} />
        <Input label="Price (₹)" type="number" step="0.01" required value={priceRs} onChange={(e) => setPriceRs(e.target.value)} />
        <Input label="Initial stock qty" type="number" required value={qty} onChange={(e) => setQty(e.target.value)} />
      </div>
      <Button type="submit" variant="primary" loading={saving} loadingText="Publishing...">
        Publish Product
      </Button>
    </form>
  );
}

export function FarmerCreateProducePanel({ userId, onCreated }: { userId: string; onCreated: () => void }) {
  const [crop, setCrop] = useState('');
  const [unit, setUnit] = useState<'kg' | 'bag'>('kg');
  const [bagWeight, setBagWeight] = useState('');
  const [priceRs, setPriceRs] = useState('');
  const [qty, setQty] = useState('100');
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const pricePaise = Math.round(Number(priceRs) * 100);
    if (crop.trim().length < 2 || !pricePaise || pricePaise <= 0 || Number(qty) <= 0) {
      setMsg('Enter valid crop name, positive price, and positive quantity.');
      return;
    }
    if (unit === 'bag' && (!bagWeight || Number(bagWeight) <= 0)) {
      setMsg('Bag weight in kg is required for bag pricing.');
      return;
    }
    setSaving(true);
    try {
      const { data: farmer } = await supabase.from('farmer_profiles').select('id').eq('user_id', userId).single();
      if (!farmer?.id) throw new Error('Farmer profile not found.');

      const { error } = await supabase.from('farm_products').insert({
        farmer_id: farmer.id,
        crop: crop.trim(),
        available_qty: Number(qty),
        unit,
        price_paise: pricePaise,
        bag_weight_kg: unit === 'bag' ? Number(bagWeight) : null,
        harvest_date: harvestDate,
        cod_enabled: true,
        is_active: true,
      });
      if (error) throw error;
      setCrop('');
      setPriceRs('');
      setMsg('Farm produce published.');
      onCreated();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Could not publish produce.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
      <h2 className="text-lg font-bold text-agri-text">List Fresh Farm Produce</h2>
      {msg && <AlertBanner tone="info" message={msg} />}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input label="Crop name" required value={crop} onChange={(e) => setCrop(e.target.value)} />
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-agri-text">Unit</label>
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as 'kg' | 'bag')}
            className="min-h-[48px] px-3 rounded-sm border border-agri-border-strong bg-agri-surface text-base"
          >
            <option value="kg">Per kg</option>
            <option value="bag">Per bag</option>
          </select>
        </div>
        {unit === 'bag' && (
          <Input label="Bag weight (kg)" type="number" step="0.1" required value={bagWeight} onChange={(e) => setBagWeight(e.target.value)} />
        )}
        <Input label={`Price per ${unit} (₹)`} type="number" step="0.01" required value={priceRs} onChange={(e) => setPriceRs(e.target.value)} />
        <Input label={`Available quantity (${unit})`} type="number" step="0.1" required value={qty} onChange={(e) => setQty(e.target.value)} />
        <Input label="Harvest date" type="date" required value={harvestDate} onChange={(e) => setHarvestDate(e.target.value)} />
      </div>
      <Button type="submit" variant="primary" loading={saving} loadingText="Publishing...">
        Publish Farm Produce
      </Button>
    </form>
  );
}

export function OwnerCreateEquipmentPanel({ userId, onCreated }: { userId: string; onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [dailyRs, setDailyRs] = useState('');
  const [depositRs, setDepositRs] = useState('2000');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from('categories')
      .select('id, name')
      .eq('module', 'rental')
      .eq('is_active', true)
      .then(({ data }) => {
        const rows = (data ?? []) as Array<{ id: string; name: string }>;
        setCategories(rows);
        if (rows[0]) setCategoryId(rows[0].id);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const dailyPaise = Math.round(Number(dailyRs) * 100);
    const depositPaise = Math.round(Number(depositRs || '0') * 100);
    if (title.trim().length < 3 || !dailyPaise || dailyPaise <= 0) {
      setMsg('Enter machine title (3+ chars) and positive daily rate.');
      return;
    }
    setSaving(true);
    try {
      const { data: owner } = await supabase.from('equipment_owners').select('id, address_id').eq('user_id', userId).single();
      if (!owner?.id) throw new Error('Equipment owner profile not found.');

      const { error } = await supabase.from('equipment').insert({
        owner_id: owner.id,
        category_id: categoryId,
        address_id: owner.address_id,
        title: title.trim(),
        daily_paise: dailyPaise,
        deposit_paise: depositPaise,
        is_active: true,
      });
      if (error) throw error;
      setTitle('');
      setDailyRs('');
      setMsg('Equipment listed successfully.');
      onCreated();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Could not list equipment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
      <h2 className="text-lg font-bold text-agri-text">Add Rental Equipment</h2>
      {msg && <AlertBanner tone="info" message={msg} />}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input label="Machine title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-agri-text">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="min-h-[48px] px-3 rounded-sm border border-agri-border-strong bg-agri-surface text-base"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <Input label="Daily rate (₹)" type="number" step="0.01" required value={dailyRs} onChange={(e) => setDailyRs(e.target.value)} />
        <Input label="Security deposit (₹)" type="number" step="0.01" value={depositRs} onChange={(e) => setDepositRs(e.target.value)} />
      </div>
      <Button type="submit" variant="primary" loading={saving} loadingText="Publishing...">
        Publish Equipment
      </Button>
    </form>
  );
}
