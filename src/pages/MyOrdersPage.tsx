import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatDateIST, formatINR } from '../lib/format';
import { fetchMyOrders } from '../services/ecommerce';
import type { OrderRecord } from '../types/ecommerce';

export function MyOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetchMyOrders(user.id)
      .then(setOrders)
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-agri-text">My Orders</h1>

      {loading ? (
        <div className="h-40 rounded-md bg-agri-surface-alt animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="p-8 rounded-md bg-agri-surface border border-agri-border text-center space-y-3">
          <p className="text-base font-semibold">You have not placed any orders yet.</p>
          <Link to="/products" className="text-sm font-semibold text-agri-primary hover:underline">
            Browse Agricultural Products →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <Link
              key={order.id}
              to={`/orders/${order.id}`}
              className="block p-4 rounded-md bg-agri-surface border border-agri-border shadow-card hover:border-agri-primary transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-agri-text">{order.order_number}</span>
                <StatusBadge
                  label={order.status}
                  tone={
                    order.status === 'COMPLETED' || order.status === 'PAID' || order.status === 'CONFIRMED'
                      ? 'success'
                      : order.status === 'CANCELLED' || order.status === 'REJECTED' || order.status === 'EXPIRED'
                        ? 'error'
                        : 'warning'
                  }
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-agri-muted">
                <span>
                  {order.type} · {order.payment_method} · {formatDateIST(order.created_at)}
                </span>
                <span className="font-bold text-agri-text">{formatINR(order.total_paise)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
