import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface BookingRow {
  id: string;
  booking_number: string;
  status: string;
  total_paise: number;
  equipment: { title: string } | null;
}

export function MyRentalsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBookings = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('rental_bookings')
      .select('id, booking_number, status, total_paise, equipment(title)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false });
    setBookings((data ?? []) as unknown as BookingRow[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    await supabase.rpc('cancel_rental_booking', { p_booking_id: bookingId });
    loadBookings();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-agri-text">My Equipment Rentals</h1>

      {loading ? (
        <div className="h-40 rounded-md bg-agri-surface-alt animate-pulse" />
      ) : bookings.length === 0 ? (
        <div className="p-8 rounded-md bg-agri-surface border border-agri-border text-center space-y-3">
          <p className="text-base font-semibold">No rental bookings yet.</p>
          <Link to="/equipment" className="text-sm font-semibold text-agri-primary hover:underline">
            Browse Equipment Rental →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const canCancel = ['REQUESTED', 'APPROVED_AWAITING_PAYMENT', 'CONFIRMED'].includes(b.status);
            return (
              <div key={b.id} className="p-4 rounded-md bg-agri-surface border border-agri-border shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-bold text-agri-text">
                    {b.booking_number} — {b.equipment?.title || 'Equipment'}
                  </p>
                  <p className="text-sm font-semibold text-agri-muted">{formatINR(b.total_paise)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={b.status}
                    tone={
                      b.status === 'CONFIRMED' || b.status === 'COMPLETED'
                        ? 'success'
                        : b.status === 'REJECTED' || b.status === 'CANCELLED' || b.status === 'EXPIRED'
                          ? 'error'
                          : 'warning'
                    }
                  />
                  {b.status === 'APPROVED_AWAITING_PAYMENT' && (
                    <Link
                      to={`/payments/${b.id}/status?type=rental`}
                      className="tap-target inline-flex items-center px-3 py-2 rounded-md bg-agri-primary text-white text-sm font-semibold"
                    >
                      Pay Now
                    </Link>
                  )}
                  {canCancel && (
                    <Button type="button" variant="outline" onClick={() => handleCancel(b.id)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
