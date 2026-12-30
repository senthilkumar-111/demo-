import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Tractor } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Input } from '../components/ui/Input';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatINR } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export interface EquipmentView {
  id: string;
  title: string;
  description: string;
  hourly_paise: number | null;
  daily_paise: number | null;
  weekly_paise: number | null;
  deposit_paise: number;
  transport_charge_paise: number;
  operator_available: boolean;
  operator_daily_paise: number;
  fuel_terms: string;
  cancellation_terms: string;
  damage_terms: string;
  owner_name: string;
  district: string;
  category_name: string;
}

export function EquipmentRentalPage() {
  const [items, setItems] = useState<EquipmentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [district, setDistrict] = useState('');

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setItems([]);
      setLoading(false);
      return;
    }
    try {
      const { data, error: err } = await supabase
        .from('equipment')
        .select(
          `
          id, title, description, hourly_paise, daily_paise, weekly_paise, deposit_paise,
          transport_charge_paise, operator_available, operator_daily_paise, fuel_terms,
          cancellation_terms, damage_terms,
          categories(name),
          equipment_owners(display_name),
          addresses(district)
        `,
        )
        .eq('is_active', true);
      if (err) throw err;

      const mapped: EquipmentView[] = (data ?? []).map((row: Record<string, unknown>) => {
        const cat = row.categories as { name?: string } | null;
        const owner = row.equipment_owners as { display_name?: string } | null;
        const addr = row.addresses as { district?: string } | null;
        return {
          id: row.id as string,
          title: row.title as string,
          description: (row.description as string) || '',
          hourly_paise: row.hourly_paise as number | null,
          daily_paise: row.daily_paise as number | null,
          weekly_paise: row.weekly_paise as number | null,
          deposit_paise: Number(row.deposit_paise ?? 0),
          transport_charge_paise: Number(row.transport_charge_paise ?? 0),
          operator_available: Boolean(row.operator_available),
          operator_daily_paise: Number(row.operator_daily_paise ?? 0),
          fuel_terms: (row.fuel_terms as string) || '',
          cancellation_terms: (row.cancellation_terms as string) || '',
          damage_terms: (row.damage_terms as string) || '',
          category_name: cat?.name || 'Farm Equipment',
          owner_name: owner?.display_name || 'Verified Owner',
          district: addr?.district || 'Local District',
        };
      });
      setItems(mapped);
    } catch {
      setError('Could not load rental equipment. Try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const d = district.trim().toLowerCase();
    return items.filter((e) => {
      if (q && !e.title.toLowerCase().includes(q) && !e.category_name.toLowerCase().includes(q)) return false;
      if (d && !e.district.toLowerCase().includes(d)) return false;
      return true;
    });
  }, [items, query, district]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 lg:px-8 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-agri-text">Agricultural Equipment Rental</h1>
        <p className="text-sm text-agri-muted">Rent tractors, harvesters, and sprayers with clear rates, deposits, and terms.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input label="Search machine or category" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g., Tractor, Sprayer..." />
        <Input label="District" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Enter district..." />
      </div>

      {error && <AlertBanner tone="error" message={error} />}

      {loading ? (
        <div className="h-48 rounded-md bg-agri-surface-alt animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-md bg-agri-surface border border-agri-border text-center space-y-2">
          <Tractor className="w-10 h-10 text-agri-muted mx-auto" aria-hidden="true" />
          <p className="text-base font-bold">No rental equipment available yet</p>
          <p className="text-sm text-agri-muted">Verified equipment owners will appear here once machines are listed.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((eq) => (
            <article key={eq.id} className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-agri-muted">{eq.category_name}</span>
                  <StatusBadge label={eq.district} tone="neutral" />
                </div>
                <h2 className="text-lg font-bold text-agri-text">{eq.title}</h2>
                <p className="text-xs text-agri-muted">Owner: {eq.owner_name}</p>
                <div className="text-sm font-semibold text-agri-text">
                  {eq.daily_paise
                    ? `${formatINR(eq.daily_paise)} / day`
                    : eq.hourly_paise
                      ? `${formatINR(eq.hourly_paise)} / hr`
                      : `${formatINR(eq.weekly_paise || 0)} / week`}
                </div>
              </div>

              <Link
                to={`/equipment/${eq.id}`}
                className="tap-target inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-agri-earth text-white font-semibold text-sm hover:bg-agri-earth-hover"
              >
                View Rates & Availability
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
