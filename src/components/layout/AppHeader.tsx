import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Search, ShoppingCart, Sprout, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import type { Locale } from '../../lib/i18n';
import type { RoleCode } from '../../types/auth';
import { AlertBanner } from '../ui/AlertBanner';
import { Button } from '../ui/Button';

const ROLE_DASHBOARD_PATH: Record<RoleCode, string> = {
  customer: '/dashboard/customer',
  farmer: '/dashboard/farmer',
  seller: '/dashboard/seller',
  owner: '/dashboard/owner',
  admin: '/dashboard/admin',
};

const ROLE_LABELS: Record<RoleCode, string> = {
  customer: 'Customer',
  farmer: 'Farmer',
  seller: 'Seller',
  owner: 'Equipment Owner',
  admin: 'Admin',
};

export function AppHeader() {
  const { user, profile, roles, activeRole, switchRole, signOut, sessionExpired, clearSessionExpired } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
    setMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-agri-surface border-b border-agri-border shadow-card">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-agri-primary focus:text-white focus:px-4 focus:py-2 focus:rounded-sm"
      >
        Skip to main content
      </a>

      <div className="max-w-[1280px] mx-auto px-4 lg:px-8">
        {/* Top Row */}
        <div className="flex items-center justify-between gap-3 min-h-[60px] lg:min-h-[72px]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden tap-target inline-flex items-center justify-center rounded-sm text-agri-text hover:bg-agri-surface-alt"
            >
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <Link
              to="/"
              className="tap-target inline-flex items-center gap-2 text-agri-primary font-bold text-xl tracking-tight"
            >
              <Sprout className="w-7 h-7 shrink-0" aria-hidden="true" />
              <span>{t('brand')}</span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
            <Link to="/products" className="tap-target inline-flex items-center px-3 py-2 rounded-sm text-sm font-semibold hover:bg-agri-surface-alt">
              Products
            </Link>
            <Link to="/equipment" className="tap-target inline-flex items-center px-3 py-2 rounded-sm text-sm font-semibold hover:bg-agri-surface-alt">
              Rentals
            </Link>
            <Link to="/farm-products" className="tap-target inline-flex items-center px-3 py-2 rounded-sm text-sm font-semibold hover:bg-agri-surface-alt">
              Farm Direct
            </Link>
          </nav>

          {/* Desktop Search */}
          <form onSubmit={handleSearchSubmit} className="hidden lg:flex items-center gap-2 flex-1 max-w-md">
            <label htmlFor="desktop-search" className="sr-only">
              Search AgriMart
            </label>
            <input
              id="desktop-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="min-h-[44px] w-full px-3 rounded-sm border border-agri-border-strong bg-agri-surface text-base"
            />
            <Button type="submit" variant="primary" className="min-h-[44px] px-4 shrink-0">
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{t('searchBtn')}</span>
            </Button>
          </form>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <label htmlFor="locale-select" className="sr-only">
              Language
            </label>
            <select
              id="locale-select"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="min-h-[44px] px-2 rounded-sm border border-agri-border-strong bg-agri-surface text-sm font-medium"
            >
              <option value="en">EN</option>
              <option value="ta">தமிழ்</option>
              <option value="hi">हिंदी</option>
            </select>

            <Link
              to="/cart"
              aria-label="Shopping Cart"
              className="tap-target inline-flex items-center justify-center rounded-sm hover:bg-agri-surface-alt px-2"
            >
              <ShoppingCart className="w-5 h-5 text-agri-text" aria-hidden="true" />
            </Link>

            {user ? (
              <div className="hidden lg:flex items-center gap-2">
                {roles.length > 1 && (
                  <select
                    aria-label="Switch active role"
                    value={activeRole}
                    onChange={(e) => {
                      const next = e.target.value as RoleCode;
                      switchRole(next);
                      navigate(ROLE_DASHBOARD_PATH[next]);
                    }}
                    className="min-h-[44px] px-2.5 rounded-sm border border-agri-primary bg-agri-primary-tint text-sm font-semibold text-agri-text"
                  >
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                )}
                <Link
                  to={ROLE_DASHBOARD_PATH[activeRole]}
                  className="tap-target inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-agri-border-strong text-sm font-semibold hover:bg-agri-surface-alt"
                >
                  <User className="w-4 h-4" aria-hidden="true" />
                  <span className="max-w-[120px] truncate">{profile?.name || 'Dashboard'}</span>
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="tap-target inline-flex items-center gap-1.5 px-3 py-2 rounded-sm text-sm font-semibold text-agri-error hover:bg-agri-error-bg"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>{t('logout')}</span>
                </button>
              </div>
            ) : (
              <div className="hidden lg:flex items-center gap-2">
                <Link
                  to="/login"
                  className="tap-target inline-flex items-center px-3.5 py-2 rounded-sm border-2 border-agri-primary text-agri-primary font-semibold text-sm hover:bg-agri-primary-tint"
                >
                  {t('login')}
                </Link>
                <Link
                  to="/register"
                  className="tap-target inline-flex items-center px-3.5 py-2 rounded-sm bg-agri-primary text-white font-semibold text-sm hover:bg-agri-primary-hover"
                >
                  {t('register')}
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Search Bar */}
        <form onSubmit={handleSearchSubmit} className="lg:hidden pb-3 flex items-center gap-2">
          <label htmlFor="mobile-search" className="sr-only">
            Search AgriMart
          </label>
          <input
            id="mobile-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="min-h-[48px] w-full px-3 rounded-sm border border-agri-border-strong bg-agri-surface text-base"
          />
          <Button type="submit" variant="primary" className="min-h-[48px] px-4 shrink-0">
            <Search className="w-5 h-5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">{t('searchBtn')}</span>
          </Button>
        </form>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-agri-border bg-agri-surface px-4 py-3 flex flex-col gap-1"
        >
          <Link to="/products" onClick={() => setMenuOpen(false)} className="tap-target flex items-center px-3 rounded-sm font-semibold hover:bg-agri-surface-alt">
            Agricultural Products
          </Link>
          <Link to="/equipment" onClick={() => setMenuOpen(false)} className="tap-target flex items-center px-3 rounded-sm font-semibold hover:bg-agri-surface-alt">
            Equipment Rental
          </Link>
          <Link to="/farm-products" onClick={() => setMenuOpen(false)} className="tap-target flex items-center px-3 rounded-sm font-semibold hover:bg-agri-surface-alt">
            Direct Farm Products
          </Link>
          <hr className="my-2 border-agri-border" />
          {user ? (
            <>
              <Link
                to={ROLE_DASHBOARD_PATH[activeRole]}
                onClick={() => setMenuOpen(false)}
                className="tap-target flex items-center px-3 rounded-sm font-semibold text-agri-primary hover:bg-agri-primary-tint"
              >
                My Dashboard ({ROLE_LABELS[activeRole]})
              </Link>
              <Link
                to="/apply/farmer"
                onClick={() => setMenuOpen(false)}
                className="tap-target flex items-center px-3 rounded-sm font-medium hover:bg-agri-surface-alt"
              >
                Apply as Farmer / Seller / Owner
              </Link>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  setMenuOpen(false);
                }}
                className="tap-target flex items-center px-3 rounded-sm font-semibold text-agri-error hover:bg-agri-error-bg text-left"
              >
                {t('logout')}
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="tap-target inline-flex items-center justify-center rounded-sm border-2 border-agri-primary text-agri-primary font-semibold"
              >
                {t('login')}
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className="tap-target inline-flex items-center justify-center rounded-sm bg-agri-primary text-white font-semibold"
              >
                {t('register')}
              </Link>
            </div>
          )}
        </nav>
      )}

      {/* Global Offline / Session Expired Banners */}
      {!isOnline && (
        <div className="max-w-[1280px] mx-auto px-4 lg:px-8 pb-2">
          <AlertBanner tone="offline" message={t('offlineBanner')} />
        </div>
      )}
      {sessionExpired && (
        <div className="max-w-[1280px] mx-auto px-4 lg:px-8 pb-2">
          <AlertBanner
            tone="warning"
            message="Your session expired for security. Please sign in again."
            action={
              <Link
                to="/login"
                onClick={clearSessionExpired}
                className="tap-target inline-flex items-center px-3 py-1.5 rounded-sm bg-agri-text text-white text-sm font-semibold"
              >
                Sign In
              </Link>
            }
          />
        </div>
      )}
    </header>
  );
}
