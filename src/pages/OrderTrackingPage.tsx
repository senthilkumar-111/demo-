import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatDateIST, formatINR } from '../lib/format';
import { supabase } from '../lib/supabase';
import { cancelOrder } from '../services/ecommerce';
import type { OrderRecord } from '../types/ecommerce';

const TIMELINE_STEPS = ['CONFIRMED', 'PACKED', 'DISPATCHED', 'DELIVERED', 'COMPLETED'];

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const { data, error: err } = await supabase.from('orders').select('*').eq('id', id).maybeSingle();
    if (err || !data) {
      setError('Order not found or you do not have access to view it.');
    } else {
      setOrder(data as OrderRecord);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleCancel = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      await cancelOrder(order.id);
      await loadOrder();
    } catch {
      setError('Could not cancel order at this stage.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10" role="status">
        <div className="h-48 rounded-md bg-agri-surface-alt animate-pulse" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
        <AlertBanner tone="error" message={error || 'Order not found.'} />
        <Link to="/orders" className="text-sm font-semibold text-agri-primary hover:underline">
          ← Back to My Orders
        </Link>
      </div>
    );
  }

  const canCancel = !['DISPATCHED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED'].includes(
    order.status,
  );
  const activeStepIdx = TIMELINE_STEPS.indexOf(order.status === 'PAID' ? 'CONFIRMED' : order.status);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <Link to="/orders" className="inline-block text-sm font-semibold text-agri-primary hover:underline py-1">
        ← Back to My Orders
      </Link>

      {error && <AlertBanner tone="error" message={error} />}

      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-agri-text">Order {order.order_number}</h1>
            <p className="text-sm text-agri-muted">Placed on {formatDateIST(order.created_at)}</p>
          </div>
          <StatusBadge
            label={order.status}
            tone={
              order.status === 'COMPLETED' || order.status === 'CONFIRMED' || order.status === 'PAID'
                ? 'success'
                : order.status === 'CANCELLED' || order.status === 'REJECTED' || order.status === 'EXPIRED'
                  ? 'error'
                  : 'warning'
            }
          />
        </div>

        {/* Status Stepper */}
        <ol className="space-y-2 border-t border-b border-agri-border py-4" aria-label="Order progress">
          {TIMELINE_STEPS.map((step, idx) => {
            const done = activeStepIdx >= idx;
            return (
              <li
                key={step}
                aria-current={activeStepIdx === idx ? 'step' : undefined}
                className="flex items-center gap-2.5 text-sm"
              >
                {done ? (
                  <CheckCircle2 className="w-5 h-5 text-agri-primary shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="w-5 h-5 text-agri-border-strong shrink-0" aria-hidden="true" />
                )}
                <span className={done ? 'font-bold text-agri-text' : 'text-agri-muted'}>{step}</span>
              </li>
            );
          })}
        </ol>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-agri-muted">Total Amount ({order.payment_method})</p>
            <p className="text-xl font-bold text-agri-text">{formatINR(order.total_paise)}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {order.status === 'AWAITING_PAYMENT' && (
              <Link
                to={`/payments/${order.id}/status?type=order`}
                className="tap-target inline-flex items-center px-4 py-2.5 rounded-md bg-agri-primary text-white font-semibold text-sm"
              >
                Pay Now (Razorpay Test Mode)
              </Link>
            )}
            {canCancel && (
              <Button type="button" variant="danger" loading={cancelling} loadingText="Cancelling..." onClick={handleCancel}>
                Cancel Order
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
