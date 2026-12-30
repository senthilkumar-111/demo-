import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatINR } from '../lib/format';
import { startRazorpayTestPayment } from '../lib/razorpay';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function PaymentStatusPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const targetType = searchParams.get('type') === 'rental' ? 'rental' : 'order';

  const [status, setStatus] = useState<'loading' | 'awaiting' | 'paid' | 'pending' | 'failed' | 'expired' | 'refunding'>('loading');
  const [amountPaise, setAmountPaise] = useState<number>(0);
  const [payError, setPayError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const checkStatus = useCallback(async () => {
    if (!id || !isSupabaseConfigured) {
      setStatus('awaiting');
      return;
    }
    setStatus('loading');
    const table = targetType === 'rental' ? 'rental_bookings' : 'orders';
    const { data } = await supabase.from(table).select('status, total_paise').eq('id', id).maybeSingle();
    if (!data) {
      setStatus('failed');
      return;
    }
    setAmountPaise(Number(data.total_paise ?? 0));
    const s = data.status as string;
    if (s === 'PAID' || s === 'CONFIRMED') setStatus('paid');
    else if (s === 'EXPIRED') setStatus('expired');
    else if (s === 'CANCELLED') setStatus('refunding');
    else setStatus('awaiting');
  }, [id, targetType]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const handlePayNow = async () => {
    if (!id) return;
    setPaying(true);
    setPayError(null);
    await startRazorpayTestPayment({
      targetType,
      targetId: id,
      onSuccess: () => {
        setPaying(false);
        setStatus('paid');
      },
      onFailure: (msg) => {
        setPaying(false);
        setPayError(msg);
        setStatus('failed');
      },
    });
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-10 space-y-5">
      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-agri-text">Payment Status</h1>
          <StatusBadge
            label={status.toUpperCase()}
            tone={status === 'paid' ? 'success' : status === 'failed' || status === 'expired' ? 'error' : 'warning'}
          />
        </div>

        {amountPaise > 0 && <p className="text-2xl font-bold text-agri-text">{formatINR(amountPaise)}</p>}

        {status === 'paid' && (
          <AlertBanner tone="success" message="Payment verified! Your order or booking is confirmed." />
        )}
        {status === 'awaiting' && (
          <AlertBanner
            tone="info"
            message="Ready for online payment via Razorpay test mode. Complete payment within the 30-minute window."
          />
        )}
        {status === 'pending' && (
          <AlertBanner tone="warning" message="Waiting for bank confirmation. Please do not pay again." />
        )}
        {status === 'failed' && (
          <AlertBanner
            tone="error"
            message={payError || 'Payment did not go through. Any debited amount is automatically refunded.'}
          />
        )}
        {status === 'expired' && (
          <AlertBanner tone="error" message="The 30-minute payment window expired and stock/dates were released." />
        )}
        {status === 'refunding' && (
          <AlertBanner tone="info" message="Refund in progress. Usually reaches your bank in 5–7 business days." />
        )}

        {(status === 'awaiting' || status === 'failed') && (
          <Button type="button" variant="primary" fullWidth loading={paying} loadingText="Opening Razorpay..." onClick={handlePayNow}>
            {status === 'failed' ? 'Retry Razorpay Test Payment' : 'Pay Now (Razorpay Test Mode)'}
          </Button>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <Button type="button" variant="outline" onClick={checkStatus}>
            Refresh Status
          </Button>
          <Link
            to={targetType === 'rental' ? '/rentals' : `/orders/${id}`}
            className="tap-target inline-flex items-center justify-center px-4 py-2.5 rounded-md border border-agri-border-strong text-agri-text font-semibold text-sm hover:bg-agri-surface-alt"
          >
            {targetType === 'rental' ? 'View My Rentals' : 'Track Order'}
          </Link>
        </div>
      </div>
    </div>
  );
}
