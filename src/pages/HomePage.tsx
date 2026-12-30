import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Tractor, Wheat, ShieldCheck, Truck, CheckCircle2, Phone } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { formatINR } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function HomePage() {
  const { t } = useI18n();
  const [featuredProducts, setFeaturedProducts] = useState<Array<{ id: string; title: string; price_paise: number; unit: string }>>([]);
  const [featuredEquipment, setFeaturedEquipment] = useState<Array<{ id: string; title: string; daily_paise: number | null }>>([]);
  const [featuredProduce, setFeaturedProduce] = useState<Array<{ id: string; crop: string; price_paise: number; unit: string }>>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    Promise.all([
      supabase.from('products').select('id, title, price_paise, unit').eq('is_active', true).limit(3),
      supabase.from('equipment').select('id, title, daily_paise').eq('is_active', true).limit(3),
      supabase.from('farm_products').select('id, crop, price_paise, unit').eq('is_active', true).limit(3),
    ]).then(([pRes, eRes, fRes]) => {
      setFeaturedProducts((pRes.data ?? []) as Array<{ id: string; title: string; price_paise: number; unit: string }>);
      setFeaturedEquipment((eRes.data ?? []) as Array<{ id: string; title: string; daily_paise: number | null }>);
      setFeaturedProduce((fRes.data ?? []) as Array<{ id: string; crop: string; price_paise: number; unit: string }>);
    });
  }, []);

  return (
    <div className="space-y-10 pb-10">
      {/* 2. Hero with three prominent buttons */}
      <section className="bg-agri-primary-tint border-b border-agri-border">
        <div className="max-w-[1280px] mx-auto px-4 lg:px-8 py-8 lg:py-14">
          <div className="max-w-3xl">
            <h1 className="text-[26px] lg:text-[36px] font-bold text-agri-text leading-tight">
              {t('brand')} — Farm Supplies, Equipment & Direct Produce
            </h1>
            <p className="mt-3 text-base lg:text-lg text-agri-muted">{t('tagline')}</p>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3 lg:gap-4">
            <Link
              to="/products"
              className="tap-target min-h-[52px] flex items-center justify-center gap-2.5 px-5 py-3 rounded-md bg-agri-primary text-white font-semibold text-base hover:bg-agri-primary-hover transition-colors text-center"
            >
              <ShoppingBag className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t('shopProducts')}</span>
            </Link>

            <Link
              to="/equipment"
              className="tap-target min-h-[52px] flex items-center justify-center gap-2.5 px-5 py-3 rounded-md bg-agri-earth text-white font-semibold text-base hover:bg-agri-earth-hover transition-colors text-center"
            >
              <Tractor className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t('rentEquipment')}</span>
            </Link>

            <Link
              to="/farm-products"
              className="tap-target min-h-[52px] flex items-center justify-center gap-2.5 px-5 py-3 rounded-md bg-agri-amber text-agri-text font-semibold text-base hover:brightness-95 transition-colors text-center"
            >
              <Wheat className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{t('buyDirect')}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Discovery Sections — Honest Empty States until live listings exist in Phases 3–5 */}
      <section aria-labelledby="discovery-heading" className="max-w-[1280px] mx-auto px-4 lg:px-8 space-y-8">
        <h2 id="discovery-heading" className="sr-only">
          Marketplace Listings
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-agri-text">Featured Products</h3>
              <Link to="/products" className="text-sm font-semibold text-agri-primary hover:underline py-1">
                Browse all
              </Link>
            </div>
            {featuredProducts.length === 0 ? (
              <p className="mt-3 text-sm text-agri-muted">
                No verified supply products are published yet. Approved sellers will appear here once listings are added.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {featuredProducts.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <Link to={`/products/${p.id}`} className="font-semibold text-agri-primary hover:underline truncate">
                      {p.title}
                    </Link>
                    <span className="font-bold shrink-0">{formatINR(p.price_paise)}/{p.unit}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-agri-text">Available Rental Equipment</h3>
              <Link to="/equipment" className="text-sm font-semibold text-agri-primary hover:underline py-1">
                Browse all
              </Link>
            </div>
            {featuredEquipment.length === 0 ? (
              <p className="mt-3 text-sm text-agri-muted">
                No rental machines are listed yet. Verified equipment owners can list tractors and tools after approval.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {featuredEquipment.map((eq) => (
                  <li key={eq.id} className="flex justify-between gap-2">
                    <Link to={`/equipment/${eq.id}`} className="font-semibold text-agri-primary hover:underline truncate">
                      {eq.title}
                    </Link>
                    {eq.daily_paise && <span className="font-bold shrink-0">{formatINR(eq.daily_paise)}/day</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-agri-text">Fresh Farm Products</h3>
              <Link to="/farm-products" className="text-sm font-semibold text-agri-primary hover:underline py-1">
                Browse all
              </Link>
            </div>
            {featuredProduce.length === 0 ? (
              <p className="mt-3 text-sm text-agri-muted">
                No farm produce is listed yet. Verified farmers can publish harvest batches with per-kg pricing.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {featuredProduce.map((fp) => (
                  <li key={fp.id} className="flex justify-between gap-2">
                    <Link to="/farm-products" className="font-semibold text-agri-primary hover:underline truncate">
                      {fp.crop}
                    </Link>
                    <span className="font-bold shrink-0">{formatINR(fp.price_paise)}/{fp.unit}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-5 rounded-md bg-agri-surface border border-agri-border shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-agri-text">Nearby Farmers</h3>
              <Link to="/farm-products" className="text-sm font-semibold text-agri-primary hover:underline py-1">
                Set PIN code
              </Link>
            </div>
            <p className="mt-3 text-sm text-agri-muted">
              Enter your district or 6-digit PIN code in the search page to find verified farmers near you.
            </p>
          </div>
        </div>
      </section>

      {/* 4. How AgriMart Works & Contact Strip (Reviews hidden until real reviews exist) */}
      <section aria-labelledby="how-heading" className="max-w-[1280px] mx-auto px-4 lg:px-8 space-y-6">
        <h2 id="how-heading" className="text-xl lg:text-2xl font-bold text-agri-text">
          {t('howItWorks')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-md bg-agri-surface border border-agri-border">
            <ShieldCheck className="w-7 h-7 text-agri-primary mb-2" aria-hidden="true" />
            <h3 className="text-base font-bold">1. Verified Providers Only</h3>
            <p className="text-sm text-agri-muted mt-1">
              Farmers, supply sellers, and equipment owners are verified by admins before publishing listings.
            </p>
          </div>
          <div className="p-5 rounded-md bg-agri-surface border border-agri-border">
            <CheckCircle2 className="w-7 h-7 text-agri-earth mb-2" aria-hidden="true" />
            <h3 className="text-base font-bold">2. Clear Pricing & Terms</h3>
            <p className="text-sm text-agri-muted mt-1">
              See exact per-kg produce rates, rental deposits, fuel rules, and cancellation terms before you order.
            </p>
          </div>
          <div className="p-5 rounded-md bg-agri-surface border border-agri-border">
            <Truck className="w-7 h-7 text-agri-primary mb-2" aria-hidden="true" />
            <h3 className="text-base font-bold">3. Tracked Delivery & Return</h3>
            <p className="text-sm text-agri-muted mt-1">
              Follow every order and equipment booking step-by-step from confirmation to completion.
            </p>
          </div>
        </div>

        <div className="p-5 rounded-md bg-agri-surface border border-agri-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Phone className="w-6 h-6 text-agri-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-agri-text">Need help getting started?</h3>
              <p className="text-sm text-agri-muted">Reach our support team or view FAQs in plain language.</p>
            </div>
          </div>
          <Link
            to="/contact"
            className="tap-target inline-flex items-center justify-center px-4 py-2.5 rounded-md border-2 border-agri-primary text-agri-primary font-semibold text-sm hover:bg-agri-primary-tint"
          >
            Contact Support
          </Link>
        </div>
      </section>
    </div>
  );
}
