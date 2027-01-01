import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FlagSeverity, QaStatus } from '@/types/claim';

const STATUS_CONFIG: Record<
  QaStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  ready: {
    label: 'Ready',
    className: 'border-status-green-border bg-status-green-bg text-status-green-text',
    Icon: CheckCircle2,
  },
  needs_review: {
    label: 'Needs Review',
    className: 'border-status-amber-border bg-status-amber-bg text-status-amber-text',
    Icon: AlertTriangle,
  },
  flagged: {
    label: 'High Risk',
    className: 'border-status-red-border bg-status-red-bg text-status-red-text',
    Icon: XCircle,
  },
};

export function StatusBadge({ status, className }: { status: QaStatus; className?: string }) {
  const { label, className: toneClass, Icon } = STATUS_CONFIG[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
        toneClass,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

const FLAG_SEVERITY_CONFIG: Record<
  FlagSeverity,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  high: {
    label: 'High',
    className: 'border-status-red-border bg-status-red-bg text-status-red-text',
    Icon: XCircle,
  },
  medium: {
    label: 'Medium',
    className: 'border-status-amber-border bg-status-amber-bg text-status-amber-text',
    Icon: AlertTriangle,
  },
  low: {
    label: 'Low',
    className: 'border-status-green-border bg-status-green-bg text-status-green-text',
    Icon: CheckCircle2,
  },
};

export function FlagSeverityBadge({
  severity,
  className,
}: {
  severity: FlagSeverity;
  className?: string;
}) {
  const { label, className: toneClass, Icon } = FLAG_SEVERITY_CONFIG[severity];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
        toneClass,
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {label}
    </span>
  );
}
