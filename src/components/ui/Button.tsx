import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'amber' | 'outline' | 'danger' | 'ghost';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-agri-primary text-white hover:bg-agri-primary-hover border border-transparent',
  secondary: 'bg-agri-earth text-white hover:bg-agri-earth-hover border border-transparent',
  // Harvest amber strictly uses dark text (#1F2A22) for WCAG 2.2 AA contrast (6.78:1)
  amber: 'bg-agri-amber text-agri-text hover:brightness-95 border border-transparent font-semibold',
  outline: 'bg-agri-surface text-agri-primary border-2 border-agri-primary hover:bg-agri-primary-tint',
  danger: 'bg-agri-error text-white hover:brightness-90 border border-transparent',
  ghost: 'bg-transparent text-agri-text hover:bg-agri-surface-alt border border-transparent',
};

export function Button({
  variant = 'primary',
  loading = false,
  loadingText = 'Please wait...',
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={[
        'inline-flex items-center justify-center gap-2 min-h-[48px] min-w-[44px] px-4 py-2.5',
        'rounded-md text-base font-medium transition-colors whitespace-normal text-center',
        'disabled:opacity-60 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
          <span>{loadingText}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
