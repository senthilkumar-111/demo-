import { AlertCircle, CheckCircle2, Clock, ShieldAlert, Truck } from 'lucide-react';

export type BadgeTone = 'success' | 'warning' | 'error' | 'earth' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_MAP: Record<BadgeTone, { classes: string; Icon: typeof CheckCircle2 }> = {
  success: {
    classes: 'bg-agri-primary text-white border-agri-primary',
    Icon: CheckCircle2,
  },
  warning: {
    classes: 'bg-agri-amber text-agri-text border-agri-amber',
    Icon: Clock,
  },
  error: {
    classes: 'bg-agri-error text-white border-agri-error',
    Icon: AlertCircle,
  },
  earth: {
    classes: 'bg-agri-earth text-white border-agri-earth',
    Icon: Truck,
  },
  neutral: {
    classes: 'bg-agri-surface-alt text-agri-text border-agri-border-strong',
    Icon: ShieldAlert,
  },
};

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  const { classes, Icon } = TONE_MAP[tone];
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border',
        classes,
      ].join(' ')}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
