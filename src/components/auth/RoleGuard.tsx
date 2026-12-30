import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { RoleCode } from '../../types/auth';

interface RoleGuardProps {
  allowedRoles: RoleCode[];
  children: React.ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { user, roles, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 py-12 text-center" role="status">
        <p className="text-base font-medium text-agri-muted">Checking your account permissions...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const permitted = allowedRoles.some((r) => roles.includes(r));
  if (!permitted) {
    return (
      <section
        aria-labelledby="denied-heading"
        className="max-w-lg mx-auto my-12 p-6 rounded-md bg-agri-surface border border-agri-error shadow-card text-center"
      >
        <Lock className="w-10 h-10 text-agri-error mx-auto mb-3" aria-hidden="true" />
        <h1 id="denied-heading" className="text-xl font-bold text-agri-text">
          Permission Denied (403)
        </h1>
        <p className="text-sm text-agri-muted mt-2">
          You need an approved {allowedRoles.join(' or ')} account to view this page.
        </p>
        <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/apply/farmer"
            className="tap-target inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-agri-primary text-white font-semibold text-sm"
          >
            Apply as Provider
          </Link>
          <Link
            to="/"
            className="tap-target inline-flex items-center justify-center px-4 py-2.5 rounded-md border border-agri-border-strong text-agri-text font-semibold text-sm"
          >
            Back to Home
          </Link>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
