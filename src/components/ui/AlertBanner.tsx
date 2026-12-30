import React from 'react';
import { AlertCircle, CheckCircle2, Info, WifiOff } from 'lucide-react';

export type AlertTone = 'info' | 'warning' | 'error' | 'success' | 'offline';

interface AlertBannerProps {
  tone: AlertTone;
  title?: string;
  message: string;
  action?: React.ReactNode;
}

const TONE_STYLES: Record<AlertTone, { box: string; Icon: typeof Info; role: 'status' | 'alert' }> = {
  info: {
    box: 'bg-agri-primary-tint border-agri-primary text-agri-text',
    Icon: Info,
    role: 'status',
  },
  success: {
    box: 'bg-agri-primary-tint border-agri-primary text-agri-text',
    Icon: CheckCircle2,
    role: 'status',
  },
  warning: {
    box: 'bg-agri-amber text-agri-text border-agri-amber-text',
    Icon: AlertCircle,
    role: 'alert',
  },
  error: {
    box: 'bg-agri-error-bg border-agri-error text-agri-error',
    Icon: AlertCircle,
    role: 'alert',
  },
  offline: {
    box: 'bg-agri-amber text-agri-text border-agri-amber-text',
    Icon: WifiOff,
    role: 'alert',
  },
};

export function AlertBanner({ tone, title, message, action }: AlertBannerProps) {
  const { box, Icon, role } = TONE_STYLES[tone];
  return (
    <div
      role={role}
      className={['flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-md border', box].join(
        ' ',
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm">
          {title && <p className="font-bold">{title}</p>}
          <p className="font-medium">{message}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
