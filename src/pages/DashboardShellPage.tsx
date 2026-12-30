import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Table } from 'lucide-react';
import {
  FarmerCreateProducePanel,
  OwnerCreateEquipmentPanel,
  SellerCreateProductPanel,
} from '../components/dashboard/ProviderCreatePanels';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { RoleCode } from '../types/auth';

interface PendingApp {
  user_id: string;
  provider_type: 'farmer' | 'seller' | 'owner';
  display_name: string;
  verification_status: string;
}

interface ProviderOrderRow {
  id: string;
  order_number: string;
  status: string;
  total_paise: number;
}

interface OwnerBookingRow {
  id: string;
  booking_number: string;
  status: string;
  total_paise: number;
}

export function DashboardShellPage({ role }: { role: RoleCode }) {
  const { user, profile, roles } = useAuth();
  const [pendingApps, setPendingApps] = useState<PendingApp[]>([]);
  const [providerOrders, setProviderOrders] = useState<ProviderOrderRow[]>([]);
  const [ownerBookings, setOwnerBookings] = useState<OwnerBookingRow[]>([]);
  const [reasonDraft, setReasonDraft] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [viewAsTable, setViewAsTable] = useState(false);

  const loadRoleData = useCallback(async () => {
    if (!user || !isSupabaseConfigured) return;

    if (role === 'admin') {
      const [farmers, sellers, owners] = await Promise.all([
        supabase.from('farmer_profiles').select('user_id, farm_name, verification_status').eq('verification_status', 'pending'),
        supabase.from('seller_profiles').select('user_id, business_name, verification_status').eq('verification_status', 'pending'),
        supabase.from('equipment_owners').select('user_id, display_name, verification_status').eq('verification_status', 'pending'),
      ]);
      const combined: PendingApp[] = [
        ...((farmers.data ?? []) as Array<{ user_id: string; farm_name: string; verification_status: string }>).map((f) => ({
          user_id: f.user_id,
          provider_type: 'farmer' as const,
          display_name: f.farm_name,
          verification_status: f.verification_status,
        })),
        ...((sellers.data ?? []) as Array<{ user_id: string; business_name: string; verification_status: string }>).map((s) => ({
          user_id: s.user_id,
          provider_type: 'seller' as const,
          display_name: s.business_name,
          verification_status: s.verification_status,
        })),
        ...((owners.data ?? []) as Array<{ user_id: string; display_name: string; verification_status: string }>).map((o) => ({
          user_id: o.user_id,
          provider_type: 'owner' as const,
          display_name: o.display_name,
          verification_status: o.verification_status,
        })),
      ];
      setPendingApps(combined);
    }

    if (role === 'farmer' || role === 'seller') {
      const { data } = await supabase
        .from('orders')
        .select('id, order_number, status, total_paise')
        .eq('provider_id', user.id)
        .order('created_at', { ascending: false });
      setProviderOrders((data ?? []) as ProviderOrderRow[]);
    }

    if (role === 'owner') {
      const { data } = await supabase
        .from('rental_bookings')
        .select('id, booking_number, status, total_paise')
        .order('created_at', { ascending: false });
      setOwnerBookings((data ?? []) as OwnerBookingRow[]);
    }
  }, [role, user]);

  useEffect(() => {
    loadRoleData();
  }, [loadRoleData]);

  const handleAdminVerify = async (app: PendingApp, decision: 'APPROVE' | 'REJECT') => {
    if (decision === 'REJECT' && reasonDraft.trim().length < 10) {
      setFeedback('Enter a rejection reason of at least 10 characters.');
      return;
    }
    const { error } = await supabase.rpc('admin_decide_verification', {
      p_user_id: app.user_id,
      p_provider_type: app.provider_type,
      p_decision: decision,
      p_reason: decision === 'REJECT' ? reasonDraft.trim() : null,
    });
    if (error) {
      setFeedback(error.message);
      return;
    }
    setReasonDraft('');
    setFeedback(`Application ${decision.toLowerCase()}d.`);
    loadRoleData();
  };

  const handleFarmerDecision = async (orderId: string, decision: 'APPROVE' | 'REJECT') => {
    const { error } = await supabase.rpc('decide_farm_order', {
      p_order_id: orderId,
      p_decision: decision,
      p_reason: decision === 'REJECT' ? 'Insufficient harvest stock for this batch.' : null,
    });
    if (!error) loadRoleData();
  };

  const handleOwnerDecision = async (bookingId: string, decision: 'APPROVE' | 'REJECT') => {
    const { error } = await supabase.rpc('decide_rental_booking', {
      p_booking_id: bookingId,
      p_decision: decision,
    });
    if (!error) loadRoleData();
  };

  const handleAdvanceOrder = async (orderId: string, nextStatus: 'PACKED' | 'DISPATCHED' | 'DELIVERED') => {
    const { error } = await supabase.rpc('advance_order_status', {
      p_order_id: orderId,
      p_next_status: nextStatus,
    });
    if (!error) loadRoleData();
  };

  const handleAdvanceRental = async (bookingId: string, nextStatus: 'IN_USE' | 'RETURNED') => {
    const { error } = await supabase.rpc('advance_rental_status', {
      p_booking_id: bookingId,
      p_next_status: nextStatus,
    });
    if (!error) loadRoleData();
  };

  const metricsSummary = [
    { label: 'Pending Verifications', count: pendingApps.length },
    { label: 'Provider Orders', count: providerOrders.length },
    { label: 'Rental Bookings', count: ownerBookings.length },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-agri-text capitalize">{role} Dashboard</h1>
          <p className="text-sm text-agri-muted">
            Signed in as {profile?.name || 'User'} · Roles: {roles.join(', ')}
          </p>
        </div>
        <StatusBadge label="Active Session" tone="success" />
      </div>

      {feedback && <AlertBanner tone="info" message={feedback} />}

      {/* Customer Quick Links */}
      {role === 'customer' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link to="/orders" className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card hover:border-agri-primary">
            <h2 className="text-base font-bold text-agri-text">My Orders</h2>
            <p className="text-sm text-agri-muted mt-1">Track supply & farm-direct deliveries.</p>
          </Link>
          <Link to="/rentals" className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card hover:border-agri-primary">
            <h2 className="text-base font-bold text-agri-text">My Rentals</h2>
            <p className="text-sm text-agri-muted mt-1">View equipment booking requests & payments.</p>
          </Link>
          <Link to="/wishlist" className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card hover:border-agri-primary">
            <h2 className="text-base font-bold text-agri-text">Saved Wishlist</h2>
            <p className="text-sm text-agri-muted mt-1">Move saved farm supplies to your cart.</p>
          </Link>
        </div>
      )}

      {/* Farmer & Seller Create + Orders Panel */}
      {(role === 'farmer' || role === 'seller') && user && (
        <div className="space-y-6">
          {role === 'seller' ? (
            <SellerCreateProductPanel userId={user.id} onCreated={loadRoleData} />
          ) : (
            <FarmerCreateProducePanel userId={user.id} onCreated={loadRoleData} />
          )}

          <section className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
            <h2 className="text-lg font-bold text-agri-text">Incoming Orders</h2>
            {providerOrders.length === 0 ? (
              <p className="text-sm text-agri-muted">No incoming orders yet.</p>
            ) : (
              <div className="space-y-2">
                {providerOrders.map((ord) => (
                  <div key={ord.id} className="p-3 rounded-sm border border-agri-border flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{ord.order_number}</p>
                      <p className="text-xs text-agri-muted">
                        {formatINR(ord.total_paise)} · {ord.status}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {role === 'farmer' && ord.status === 'AWAITING_CONFIRMATION' && (
                        <>
                          <Button type="button" variant="primary" onClick={() => handleFarmerDecision(ord.id, 'APPROVE')}>
                            Confirm
                          </Button>
                          <Button type="button" variant="danger" onClick={() => handleFarmerDecision(ord.id, 'REJECT')}>
                            Reject
                          </Button>
                        </>
                      )}
                      {(ord.status === 'CONFIRMED' || ord.status === 'PAID') && (
                        <Button type="button" variant="outline" onClick={() => handleAdvanceOrder(ord.id, 'PACKED')}>
                          Mark Packed
                        </Button>
                      )}
                      {ord.status === 'PACKED' && (
                        <Button type="button" variant="outline" onClick={() => handleAdvanceOrder(ord.id, 'DISPATCHED')}>
                          Mark Dispatched
                        </Button>
                      )}
                      {ord.status === 'DISPATCHED' && (
                        <Button type="button" variant="primary" onClick={() => handleAdvanceOrder(ord.id, 'DELIVERED')}>
                          Mark Delivered
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Equipment Owner Create + Bookings Panel */}
      {role === 'owner' && user && (
        <div className="space-y-6">
          <OwnerCreateEquipmentPanel userId={user.id} onCreated={loadRoleData} />

          <section className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
            <h2 className="text-lg font-bold text-agri-text">Equipment Booking Requests</h2>
            {ownerBookings.length === 0 ? (
              <p className="text-sm text-agri-muted">No booking requests yet.</p>
            ) : (
              <div className="space-y-2">
                {ownerBookings.map((b) => (
                  <div key={b.id} className="p-3 rounded-sm border border-agri-border flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{b.booking_number}</p>
                      <p className="text-xs text-agri-muted">
                        {formatINR(b.total_paise)} · {b.status}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {b.status === 'REQUESTED' && (
                        <>
                          <Button type="button" variant="primary" onClick={() => handleOwnerDecision(b.id, 'APPROVE')}>
                            Approve & Hold Dates
                          </Button>
                          <Button type="button" variant="danger" onClick={() => handleOwnerDecision(b.id, 'REJECT')}>
                            Reject
                          </Button>
                        </>
                      )}
                      {b.status === 'CONFIRMED' && (
                        <Button type="button" variant="outline" onClick={() => handleAdvanceRental(b.id, 'IN_USE')}>
                          Record Handover (In Use)
                        </Button>
                      )}
                      {b.status === 'IN_USE' && (
                        <Button type="button" variant="primary" onClick={() => handleAdvanceRental(b.id, 'RETURNED')}>
                          Record Return
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Admin Verification & Accessible Metrics */}
      {role === 'admin' && (
        <div className="space-y-6">
          <section className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-agri-text">Platform Activity Overview</h2>
              <button
                type="button"
                onClick={() => setViewAsTable((v) => !v)}
                className="tap-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-agri-border-strong text-sm font-semibold"
              >
                {viewAsTable ? <BarChart3 className="w-4 h-4" /> : <Table className="w-4 h-4" />}
                <span>{viewAsTable ? 'View as chart' : 'View as table'}</span>
              </button>
            </div>

            {viewAsTable ? (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-agri-surface-alt text-left">
                    <th className="p-2 border border-agri-border">Metric</th>
                    <th className="p-2 border border-agri-border">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {metricsSummary.map((m) => (
                    <tr key={m.label}>
                      <td className="p-2 border border-agri-border">{m.label}</td>
                      <td className="p-2 border border-agri-border font-bold">{m.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {metricsSummary.map((m) => (
                  <div key={m.label} className="p-4 rounded-sm bg-agri-bg border border-agri-border">
                    <p className="text-xs font-semibold text-agri-muted">{m.label}</p>
                    <p className="text-2xl font-bold text-agri-primary mt-1">{m.count}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
            <h2 className="text-lg font-bold text-agri-text">Pending Provider Verifications</h2>
            <input
              type="text"
              aria-label="Rejection reason (10 to 500 characters)"
              placeholder="Rejection reason (required if rejecting, min 10 chars)"
              value={reasonDraft}
              onChange={(e) => setReasonDraft(e.target.value)}
              className="min-h-[44px] w-full px-3 rounded-sm border border-agri-border-strong text-sm"
            />
            {pendingApps.length === 0 ? (
              <p className="text-sm text-agri-muted">No pending provider applications.</p>
            ) : (
              <div className="space-y-3">
                {pendingApps.map((app) => (
                  <div key={`${app.provider_type}-${app.user_id}`} className="p-3 rounded-sm border border-agri-border flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{app.display_name}</p>
                      <p className="text-xs text-agri-muted capitalize">Role: {app.provider_type}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" variant="primary" onClick={() => handleAdminVerify(app, 'APPROVE')}>
                        Approve
                      </Button>
                      <Button type="button" variant="danger" onClick={() => handleAdminVerify(app, 'REJECT')}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
