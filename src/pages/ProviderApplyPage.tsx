import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { FileUploadField } from '../components/ui/FileUploadField';
import { Input } from '../components/ui/Input';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { validatePinCode } from '../lib/validation';
import type { VerificationStatus } from '../types/auth';

type ProviderKind = 'farmer' | 'seller' | 'owner';

const META: Record<ProviderKind, { title: string; nameLabel: string; table: string; nameCol: string }> = {
  farmer: {
    title: 'Farmer Verification Application',
    nameLabel: 'Farm name',
    table: 'farmer_profiles',
    nameCol: 'farm_name',
  },
  seller: {
    title: 'Product Seller Verification Application',
    nameLabel: 'Business / Shop name',
    table: 'seller_profiles',
    nameCol: 'business_name',
  },
  owner: {
    title: 'Equipment Owner Verification Application',
    nameLabel: 'Owner / Fleet display name',
    table: 'equipment_owners',
    nameCol: 'display_name',
  },
};

export function ProviderApplyPage({ kind }: { kind: ProviderKind }) {
  const { user } = useAuth();
  const meta = META[kind];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [entityName, setEntityName] = useState('');
  const [description, setDescription] = useState('');
  const [line, setLine] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [status, setStatus] = useState<VerificationStatus | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    supabase
      .from(meta.table)
      .select(`${meta.nameCol}, verification_status, rejection_reason`)
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const row = data as unknown as Record<string, string | null>;
          setEntityName(row[meta.nameCol] || '');
          setStatus((row.verification_status as VerificationStatus) || null);
          setRejectionReason(row.rejection_reason || null);
        }
      });
  }, [user, meta.table, meta.nameCol]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (entityName.trim().length < 3) {
      setError(`${meta.nameLabel} must be at least 3 characters.`);
      setStep(1);
      return;
    }
    const pinErr = validatePinCode(pinCode);
    if (pinErr || !district.trim() || !stateName.trim() || !line.trim()) {
      setError(pinErr || 'Complete your address, district, state, and PIN code.');
      setStep(2);
      return;
    }
    if (!docFile) {
      setError('Please upload your verification document (PDF, JPG, or PNG under 10 MB).');
      setStep(3);
      return;
    }
    if (!user || !isSupabaseConfigured) {
      setError('Sign in with a configured Supabase project to submit your application.');
      return;
    }

    setSaving(true);
    try {
      const { data: addr, error: addrErr } = await supabase
        .from('addresses')
        .insert({
          user_id: user.id,
          label: `${kind} location`,
          line: line.trim(),
          village_or_city: village.trim() || district.trim(),
          district: district.trim(),
          state: stateName.trim(),
          pin_code: pinCode.trim(),
        })
        .select('id')
        .single();

      if (addrErr) throw addrErr;

      const storageKey = `${user.id}/${kind}-${Date.now()}-${docFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: uploadErr } = await supabase.storage.from('private-records').upload(storageKey, docFile);
      if (uploadErr) throw uploadErr;

      const { error: docErr } = await supabase.from('verification_documents').insert({
        user_id: user.id,
        provider_type: kind,
        doc_type: kind === 'seller' ? 'licence' : 'id_proof',
        storage_key: storageKey,
        status: 'pending',
      });
      if (docErr) throw docErr;

      const payload: Record<string, unknown> = {
        user_id: user.id,
        [meta.nameCol]: entityName.trim(),
        address_id: addr.id,
        verification_status: 'pending',
      };
      if (kind === 'farmer') {
        payload.description = description.trim();
      }

      const { error: profErr } = await supabase.from(meta.table).upsert(payload, { onConflict: 'user_id' });
      if (profErr) throw profErr;

      setStatus('pending');
    } catch {
      setError('Could not submit application. Please check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const isReadOnly = status === 'pending' || status === 'approved' || status === 'suspended';

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-agri-text">{meta.title}</h1>
        {status && (
          <StatusBadge
            label={status.toUpperCase()}
            tone={
              status === 'approved'
                ? 'success'
                : status === 'pending'
                  ? 'warning'
                  : status === 'rejected' || status === 'suspended'
                    ? 'error'
                    : 'neutral'
            }
          />
        )}
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <Link to="/apply/farmer" className={`px-3 py-1.5 rounded-full border ${kind === 'farmer' ? 'bg-agri-primary text-white border-agri-primary' : 'bg-agri-surface border-agri-border'}`}>
          Farmer
        </Link>
        <Link to="/apply/seller" className={`px-3 py-1.5 rounded-full border ${kind === 'seller' ? 'bg-agri-primary text-white border-agri-primary' : 'bg-agri-surface border-agri-border'}`}>
          Seller
        </Link>
        <Link to="/apply/owner" className={`px-3 py-1.5 rounded-full border ${kind === 'owner' ? 'bg-agri-primary text-white border-agri-primary' : 'bg-agri-surface border-agri-border'}`}>
          Equipment Owner
        </Link>
      </div>

      {status === 'rejected' && rejectionReason && (
        <AlertBanner
          tone="error"
          title="Application rejected"
          message={`Reason: ${rejectionReason}. Update your details below and resubmit.`}
        />
      )}

      {status === 'pending' && (
        <AlertBanner
          tone="info"
          message="Your application is under admin review. Fields are read-only until a decision is made."
        />
      )}

      {error && <AlertBanner tone="error" message={error} />}

      <form onSubmit={handleSubmit} className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-5">
        <div className="flex items-center gap-2 text-xs font-semibold text-agri-muted">
          <span className={step === 1 ? 'text-agri-primary font-bold' : ''}>1. Details</span>
          <span>→</span>
          <span className={step === 2 ? 'text-agri-primary font-bold' : ''}>2. Location</span>
          <span>→</span>
          <span className={step === 3 ? 'text-agri-primary font-bold' : ''}>3. Documents</span>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <Input
              label={meta.nameLabel}
              required
              disabled={isReadOnly}
              value={entityName}
              onChange={(e) => setEntityName(e.target.value)}
            />
            {kind === 'farmer' && (
              <Input
                label="What do you grow? (optional)"
                disabled={isReadOnly}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            )}
            <Button type="button" variant="primary" fullWidth onClick={() => setStep(2)}>
              Next: Location & PIN
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Input label="Address line" required disabled={isReadOnly} value={line} onChange={(e) => setLine(e.target.value)} />
            <Input label="Village / Town" disabled={isReadOnly} value={village} onChange={(e) => setVillage(e.target.value)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="District" required disabled={isReadOnly} value={district} onChange={(e) => setDistrict(e.target.value)} />
              <Input label="State" required disabled={isReadOnly} value={stateName} onChange={(e) => setStateName(e.target.value)} />
            </div>
            <Input label="6-digit PIN code" required disabled={isReadOnly} value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button type="button" variant="primary" onClick={() => setStep(3)}>
                Next: Documents
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <FileUploadField
              label={kind === 'seller' ? 'Business / Agricultural Licence (PDF, JPG, PNG)' : 'Identity / Verification Document (PDF, JPG, PNG)'}
              kind="document"
              selectedFile={docFile}
              onFileSelect={setDocFile}
            />
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button type="submit" variant="primary" disabled={isReadOnly} loading={saving} loadingText="Submitting...">
                Submit Application
              </Button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
