import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface FarmerInfo {
  id: string;
  farm_name: string;
  description: string | null;
  district: string;
}

export function FarmerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [farmer, setFarmer] = useState<FarmerInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    supabase
      .from('farmer_profiles')
      .select('id, farm_name, description, addresses(district)')
      .eq('id', id)
      .eq('verification_status', 'approved')
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const row = data as unknown as { id: string; farm_name: string; description: string | null; addresses: { district?: string } | null };
          setFarmer({
            id: row.id,
            farm_name: row.farm_name,
            description: row.description,
            district: row.addresses?.district || 'Verified District',
          });
        }
        setLoading(false);
      });
  }, [id]);

  if (loading) return <div className="max-w-3xl mx-auto px-4 py-10 h-40 bg-agri-surface-alt animate-pulse rounded-md" />;
  if (!farmer) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
        <AlertBanner tone="error" message="Farmer profile not found." />
        <Link to="/farm-products" className="text-sm font-semibold text-agri-primary hover:underline">
          ← Back to Direct Farm Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <Link to="/farm-products" className="text-sm font-semibold text-agri-primary hover:underline">
        ← Back to Direct Farm Products
      </Link>
      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-3">
        <h1 className="text-2xl font-bold text-agri-text">{farmer.farm_name}</h1>
        <p className="text-sm text-agri-muted">District: {farmer.district} (exact farm address is private)</p>
        {farmer.description && <p className="text-base text-agri-text">{farmer.description}</p>}
      </div>
    </div>
  );
}
