import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { formatINR } from '../lib/format';
import { supabase } from '../lib/supabase';

interface RentalQuote {
  billed_hours: number;
  rental_paise: number;
  operator_paise: number;
  transport_paise: number;
  deposit_paise: number;
  total_paise: number;
  fuel_terms: string;
  cancellation_terms: string;
  damage_terms: string;
}

export function RentalBookingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [withOperator, setWithOperator] = useState(false);
  const [withTransport, setWithTransport] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [quote, setQuote] = useState<RentalQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGetQuote = async () => {
    if (!id || !startAt || !endAt) {
      setError('Select both start and end date/time.');
      return;
    }
    setQuoting(true);
    setError(null);
    setQuote(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc('quote_rental', {
        p_equipment_id: id,
        p_start: new Date(startAt).toISOString(),
        p_end: new Date(endAt).toISOString(),
        p_with_operator: withOperator,
        p_with_transport: withTransport,
      });
      if (rpcErr) throw rpcErr;
      setQuote(data as RentalQuote);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not calculate quote.';
      setError(
        msg.includes('DATES_UNAVAILABLE')
          ? 'Those dates are already booked or unavailable. Please pick different dates.'
          : msg,
      );
    } finally {
      setQuoting(false);
    }
  };

  const handleSendRequest = async () => {
    if (!id || !quote || !termsAccepted) return;
    setSubmitting(true);
    setError(null);
    try {
      const { error: rpcErr } = await supabase.rpc('request_rental_booking', {
        p_equipment_id: id,
        p_start: new Date(startAt).toISOString(),
        p_end: new Date(endAt).toISOString(),
        p_with_operator: withOperator,
        p_with_transport: withTransport,
      });
      if (rpcErr) throw rpcErr;
      navigate('/rentals');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Booking request failed.';
      setError(
        msg.includes('DATES_UNAVAILABLE')
          ? 'Those dates were just taken by another customer. Please pick new dates.'
          : msg,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
      <Link to={`/equipment/${id}`} className="text-sm font-semibold text-agri-primary hover:underline">
        ← Back to Equipment Details
      </Link>

      <h1 className="text-2xl font-bold text-agri-text">Request Equipment Rental</h1>
      {error && <AlertBanner tone="error" message={error} />}

      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Start date & time" type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} required />
          <Input label="End date & time" type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} required />
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <label className="tap-target flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={withOperator} onChange={(e) => setWithOperator(e.target.checked)} className="w-5 h-5 accent-agri-primary" />
            <span>Include operator (if available)</span>
          </label>
          <label className="tap-target flex items-center gap-2.5 cursor-pointer">
            <input type="checkbox" checked={withTransport} onChange={(e) => setWithTransport(e.target.checked)} className="w-5 h-5 accent-agri-primary" />
            <span>Request delivery / transport</span>
          </label>
        </div>

        <Button type="button" variant="outline" fullWidth loading={quoting} loadingText="Calculating quote..." onClick={handleGetQuote}>
          Get Server Price Quote
        </Button>

        {quote && (
          <div className="mt-4 p-4 rounded-sm bg-agri-bg border border-agri-primary space-y-3">
            <h2 className="text-base font-bold text-agri-text">Server-Quoted Breakdown ({quote.billed_hours} hours)</h2>
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt>Rental Charge</dt>
                <dd className="font-semibold">{formatINR(quote.rental_paise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Operator Charge</dt>
                <dd className="font-semibold">{formatINR(quote.operator_paise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Transport Charge</dt>
                <dd className="font-semibold">{formatINR(quote.transport_paise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Refundable Security Deposit</dt>
                <dd className="font-semibold">{formatINR(quote.deposit_paise)}</dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-agri-border text-base font-bold">
                <dt>Total Payable on Approval</dt>
                <dd>{formatINR(quote.total_paise)}</dd>
              </div>
            </dl>
            <p className="text-xs text-agri-muted">
              <strong>Fuel:</strong> {quote.fuel_terms} · <strong>Cancel:</strong> {quote.cancellation_terms} · <strong>Damage:</strong> {quote.damage_terms}
            </p>

            <label className="tap-target flex items-start gap-2.5 cursor-pointer text-sm pt-1">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="w-5 h-5 mt-0.5 accent-agri-primary"
              />
              <span>I agree to the fuel, cancellation, and damage responsibility terms.</span>
            </label>

            <Button
              type="button"
              variant="primary"
              fullWidth
              disabled={!termsAccepted}
              loading={submitting}
              loadingText="Sending request..."
              onClick={handleSendRequest}
            >
              Send Booking Request
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
