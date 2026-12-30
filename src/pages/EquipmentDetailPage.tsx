import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { formatDateIST, formatINR } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { EquipmentView } from './EquipmentRentalPage';

interface AvailabilitySlot {
  id: string;
  period: string;
  type: 'blackout' | 'held';
}

export function EquipmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [equipment, setEquipment] = useState<EquipmentView | null>(null);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    Promise.all([
      supabase
        .from('equipment')
        .select('*, categories(name), equipment_owners(display_name), addresses(district)')
        .eq('id', id)
        .maybeSingle(),
      supabase.from('equipment_availability').select('id, period, type').eq('equipment_id', id),
    ])
      .then(([eqRes, avRes]) => {
        if (eqRes.data) {
          const row = eqRes.data as Record<string, unknown>;
          const cat = row.categories as { name?: string } | null;
          const owner = row.equipment_owners as { display_name?: string } | null;
          const addr = row.addresses as { district?: string } | null;
          setEquipment({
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
          });
        }
        setAvailability((avRes.data ?? []) as AvailabilitySlot[]);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="max-w-3xl mx-auto px-4 py-10 h-56 bg-agri-surface-alt animate-pulse rounded-md" />;
  if (!equipment) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
        <AlertBanner tone="error" message="Equipment not found." />
        <Link to="/equipment" className="text-sm font-semibold text-agri-primary hover:underline">
          ← Back to Equipment Rental
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <Link to="/equipment" className="text-sm font-semibold text-agri-primary hover:underline">
        ← Back to Equipment Rental
      </Link>

      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-5">
        <div>
          <span className="text-xs font-semibold text-agri-muted">{equipment.category_name} · {equipment.district}</span>
          <h1 className="text-2xl font-bold text-agri-text mt-1">{equipment.title}</h1>
          <p className="text-sm text-agri-muted">Owner: {equipment.owner_name}</p>
        </div>

        {/* Mandatory Transparency Breakdown (Before Requesting) */}
        <section aria-labelledby="transparency-heading" className="rounded-sm border border-agri-border overflow-hidden">
          <h2 id="transparency-heading" className="px-4 py-2.5 bg-agri-surface-alt text-sm font-bold text-agri-text">
            Rates, Deposit & Rental Terms
          </h2>
          <dl className="divide-y divide-agri-border text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 px-4 py-2.5 gap-1">
              <dt className="font-semibold text-agri-muted">Rate Basis</dt>
              <dd className="font-medium text-agri-text">
                {[
                  equipment.hourly_paise ? `${formatINR(equipment.hourly_paise)}/hr` : null,
                  equipment.daily_paise ? `${formatINR(equipment.daily_paise)}/day` : null,
                  equipment.weekly_paise ? `${formatINR(equipment.weekly_paise)}/week` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 px-4 py-2.5 gap-1">
              <dt className="font-semibold text-agri-muted">Security Deposit</dt>
              <dd className="font-medium text-agri-text">{formatINR(equipment.deposit_paise)} (Refundable)</dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 px-4 py-2.5 gap-1">
              <dt className="font-semibold text-agri-muted">Delivery / Transport</dt>
              <dd className="font-medium text-agri-text">
                {equipment.transport_charge_paise > 0 ? formatINR(equipment.transport_charge_paise) : 'Self-pickup / Included'}
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 px-4 py-2.5 gap-1">
              <dt className="font-semibold text-agri-muted">Operator Availability</dt>
              <dd className="font-medium text-agri-text">
                {equipment.operator_available ? `Available (+${formatINR(equipment.operator_daily_paise)}/day)` : 'Not included'}
              </dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 px-4 py-2.5 gap-1">
              <dt className="font-semibold text-agri-muted">Fuel Terms</dt>
              <dd className="font-medium text-agri-text">{equipment.fuel_terms}</dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 px-4 py-2.5 gap-1">
              <dt className="font-semibold text-agri-muted">Cancellation Policy</dt>
              <dd className="font-medium text-agri-text">{equipment.cancellation_terms}</dd>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 px-4 py-2.5 gap-1">
              <dt className="font-semibold text-agri-muted">Damage Responsibility</dt>
              <dd className="font-medium text-agri-text">{equipment.damage_terms}</dd>
            </div>
          </dl>
        </section>

        {/* Availability Summary (No Customer PII) */}
        <section aria-labelledby="avail-heading" className="space-y-2">
          <h2 id="avail-heading" className="text-sm font-bold text-agri-text">
            Held & Unavailable Periods
          </h2>
          {availability.length === 0 ? (
            <p className="text-sm text-agri-muted">Currently open for all upcoming dates.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {availability.map((slot) => {
                const parts = slot.period.replace(/[\[\]()]/g, '').split(',');
                return (
                  <li key={slot.id} className="px-3 py-2 rounded-sm bg-agri-surface-alt border border-agri-border flex justify-between">
                    <span>
                      {parts[0] ? formatDateIST(parts[0]) : ''} — {parts[1] ? formatDateIST(parts[1]) : ''}
                    </span>
                    <span className="font-bold uppercase">{slot.type === 'held' ? 'Booked' : 'Unavailable'}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <Link
          to={`/equipment/${equipment.id}/book`}
          className="tap-target w-full inline-flex items-center justify-center px-5 py-3 rounded-md bg-agri-primary text-white font-semibold text-base hover:bg-agri-primary-hover"
        >
          Select Dates & Get Server Quote
        </Link>
      </div>
    </div>
  );
}
