import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function statusTextClass(status: string) {
  switch (status) {
    case 'Healthy':
    case 'Completed':
    case 'Low':
      return 'text-[#22C55E]';
    case 'Degraded':
    case 'Moderate':
    case 'Medium':
    case 'High':
    case 'In Progress':
      return 'text-[#F59E0B]';
    case 'Failed':
    case 'Critical':
      return 'text-[#EF4444]';
    case 'Maintenance':
    case 'Open':
    default:
      return 'text-[#60A5FA]';
  }
}

export function formatShortDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-6 border-b border-[#23304A]">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">{title}</h1>
        {description && <p className="mt-1 text-sm text-[#94A3B8] max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5 shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-[#23304A] bg-[#151F33] px-6 py-14 text-center">
      <Icon className="h-7 w-7 text-[#64748B]" />
      <h3 className="mt-4 text-base font-medium text-[#F8FAFC]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#94A3B8]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-sm text-[#FCA5A5]"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start sm:self-auto px-3 py-1.5 text-xs font-medium text-[#F8FAFC] rounded-md border border-[#EF4444]/40 hover:bg-[#EF4444]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function ToastNotice({
  message,
  tone = 'success',
  onClose,
}: {
  message: string;
  tone?: 'success' | 'error';
  onClose: () => void;
}) {
  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-opacity ${
        tone === 'success'
          ? 'border-[#22D3C5]/40 bg-[#10182A] text-[#F8FAFC]'
          : 'border-[#EF4444]/40 bg-[#10182A] text-[#FCA5A5]'
      }`}
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ModalDialog({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#050814]/80"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-lg border border-[#23304A] bg-[#151F33]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#23304A] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#F8FAFC]">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-[#94A3B8]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1 text-[#94A3B8] hover:bg-[#1A263E] hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <ModalDialog open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm text-[#CBD5E1] leading-relaxed">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="px-4 py-2 text-sm font-medium text-[#CBD5E1] rounded-md border border-[#23304A] hover:bg-[#1A263E] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="px-4 py-2 text-sm font-medium text-white rounded-md bg-[#EF4444] hover:bg-[#DC2626] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {busy ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-lg border border-[#23304A] bg-[#151F33] divide-y divide-[#1B273E]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5">
          <div className="h-4 w-1/4 rounded bg-[#1F2D47] animate-pulse" />
          <div className="h-4 w-1/6 rounded bg-[#1F2D47] animate-pulse" />
          <div className="h-4 w-1/6 rounded bg-[#1F2D47] animate-pulse" />
          <div className="h-4 w-1/5 rounded bg-[#1F2D47] animate-pulse ml-auto" />
        </div>
      ))}
    </div>
  );
}

export const inputClass =
  'w-full rounded-md border border-[#23304A] bg-[#0B1020] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#22D3C5] focus:outline-none focus:ring-1 focus:ring-[#22D3C5]/40 transition-colors';

export const labelClass = 'block text-xs font-medium text-[#CBD5E1] mb-1.5';

export const primaryBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-md bg-[#22D3C5] px-4 py-2 text-sm font-semibold text-[#0B1020] hover:bg-[#19BFB1] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer';

export const secondaryBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-md border border-[#23304A] bg-[#151F33] px-4 py-2 text-sm font-medium text-[#F8FAFC] hover:bg-[#1A263E] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer';
