'use client';

import * as React from 'react';
import { AlertCircle, Check, Loader2, X } from 'lucide-react';
import { cn, initials } from '@/lib/utils';
import type { ContributionStatus, PayoutStatus } from '@/types';
import { CONTRIBUTION_STATUS_LABEL, PAYOUT_STATUS_LABEL } from '@/lib/constants';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
};

const buttonVariants: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-brand-500 text-white hover:bg-brand-600 shadow-sm',
  secondary: 'bg-navy-900 text-white hover:bg-navy-700',
  outline: 'border border-line bg-white text-ink hover:bg-canvas',
  ghost: 'text-muted hover:bg-brand-50 hover:text-brand-700',
  danger: 'bg-danger text-white hover:brightness-95',
  gold: 'bg-gold-400 text-navy-900 hover:bg-gold-500',
};

const buttonSizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
};

export function Button({ variant = 'primary', size = 'md', loading, fullWidth, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55',
        buttonVariants[variant], buttonSizes[size], fullWidth && 'w-full', className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('h-11 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink placeholder:text-muted/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100', className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100', className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn('h-11 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100', className)} {...props}>{children}</select>;
}

export function Field({ label, hint, error, required, children, className }: { label: string; hint?: string; error?: string; required?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="text-sm font-semibold text-ink">{label}{required && <span className="text-danger"> *</span>}</span>
      {children}
      {error ? <span className="flex items-center gap-1 text-xs font-medium text-danger"><AlertCircle className="h-3.5 w-3.5" />{error}</span> : hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card', className)} {...props}>{children}</div>;
}

export function CardHeader({ title, subtitle, action, className }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4', className)}>
      <div>
        <h2 className="text-base font-bold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function CardBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('p-5', className)}>{children}</div>;
}

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';
const toneClasses: Record<Tone, string> = {
  neutral: 'bg-navy-50 text-muted',
  success: 'bg-brand-50 text-brand-700',
  warning: 'bg-gold-100 text-[#8a5a06]',
  danger: 'bg-red-50 text-danger',
  info: 'bg-blue-50 text-info',
  brand: 'bg-brand-500 text-white',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', toneClasses[tone], className)}>{children}</span>;
}

export function ContributionStatusBadge({ status }: { status: ContributionStatus }) {
  const tone: Record<ContributionStatus, Tone> = { EXPECTED: 'neutral', REPORTED: 'warning', VERIFIED: 'success', REJECTED: 'danger', OVERDUE: 'danger', REVERSED: 'neutral' };
  return <Badge tone={tone[status]}>{CONTRIBUTION_STATUS_LABEL[status]}</Badge>;
}

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  const tone: Record<PayoutStatus, Tone> = { PENDING: 'neutral', APPROVED: 'info', SENT: 'warning', CONFIRMED_BY_MEMBER: 'success', CONFIRMED_BY_ORGANISER: 'info', DISPUTED: 'danger', CANCELLED: 'neutral' };
  return <Badge tone={tone[status]}>{PAYOUT_STATUS_LABEL[status]}</Badge>;
}

export function StatCard({ label, value, hint, icon, tone = 'brand' }: { label: string; value: React.ReactNode; hint?: string; icon?: React.ReactNode; tone?: Tone }) {
  const iconTone: Record<Tone, string> = { neutral: 'bg-navy-50 text-muted', success: 'bg-brand-50 text-brand-600', warning: 'bg-gold-100 text-gold-500', danger: 'bg-red-50 text-danger', info: 'bg-blue-50 text-info', brand: 'bg-brand-50 text-brand-600' };
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
          <p className="tabular mt-2 truncate text-xl font-bold text-ink sm:text-2xl">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
        </div>
        {icon && <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', iconTone[tone])}>{icon}</span>}
      </div>
    </Card>
  );
}

export function ProgressBar({ value, tone = 'brand', label }: { value: number; tone?: 'brand' | 'gold' | 'success' | 'danger'; label?: string }) {
  const colors = { brand: 'bg-brand-500', gold: 'bg-gold-400', success: 'bg-success', danger: 'bg-danger' };
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div>
      {label && <div className="mb-1.5 flex justify-between text-xs font-medium text-muted"><span>Progress</span><span className="tabular">{safe}%</span></div>}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-navy-50" role="progressbar" aria-valuenow={safe} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn('h-full rounded-full transition-[width] duration-500', colors[tone])} style={{ width: `${safe}%` }} />
      </div>
    </div>
  );
}

export function Avatar({ name, size = 'md' }: { name?: string; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' };
  return <span className={cn('grid shrink-0 place-items-center rounded-full bg-brand-100 font-bold text-brand-700', sizes[size])} aria-label={name}>{initials(name)}</span>;
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">{icon ?? <AlertCircle className="h-6 w-6" />}</div>
      <p className="font-bold text-ink">{title}</p>
      {description && <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted" role="status"><Loader2 className="h-5 w-5 animate-spin" />{label}</div>;
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <AlertCircle className="h-8 w-8 text-danger" />
      <p className="mt-3 font-bold text-ink">Unable to load this information</p>
      <p className="mt-1 max-w-md text-sm text-muted">{message ?? 'Unable to connect. Check your internet connection and try again.'}</p>
      {onRetry && <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-navy-50', className)} />;
}

export function Dialog({ open, onClose, title, description, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: string; description?: string; children?: React.ReactNode; footer?: React.ReactNode; size?: 'sm' | 'md' | 'lg' }) {
  React.useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', handler); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-900/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn('animate-in max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl', size === 'sm' ? 'sm:max-w-md' : size === 'lg' ? 'sm:max-w-3xl' : 'sm:max-w-xl')}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div><h2 className="text-lg font-bold text-ink">{title}</h2>{description && <p className="mt-1 text-sm text-muted">{description}</p>}</div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-canvas" aria-label="Close dialog"><X className="h-5 w-5" /></button>
        </div>
        {children && <div className="px-5 py-5">{children}</div>}
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-canvas/60 px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Tabs({ tabs, active, onChange }: { tabs: { id: string; label: string; count?: number }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto border-b border-line px-1" role="tablist">
      {tabs.map((tab) => (
        <button key={tab.id} role="tab" aria-selected={active === tab.id} onClick={() => onChange(tab.id)}
          className={cn('relative shrink-0 px-3.5 py-3 text-sm font-semibold transition-colors', active === tab.id ? 'text-brand-600' : 'text-muted hover:text-ink')}>
          {tab.label}
          {typeof tab.count === 'number' && <span className="ml-1.5 rounded-full bg-navy-50 px-1.5 py-0.5 text-[11px]">{tab.count}</span>}
          {active === tab.id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-500" />}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-3">
      {steps.map((step, index) => (
        <li key={step} className="flex items-center gap-2">
          <span className={cn('grid h-7 w-7 place-items-center rounded-full text-xs font-bold', index < current ? 'bg-brand-500 text-white' : index === current ? 'bg-navy-900 text-white' : 'bg-navy-50 text-muted')}>
            {index < current ? <Check className="h-3.5 w-3.5" /> : index + 1}
          </span>
          <span className={cn('text-xs font-semibold', index === current ? 'text-ink' : 'text-muted')}>{step}</span>
          {index < steps.length - 1 && <span className="ml-2 hidden h-px w-6 bg-line sm:block" />}
        </li>
      ))}
    </ol>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = 'Confirm', loading, tone = 'primary', children }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; description?: string; confirmLabel?: string; loading?: boolean; tone?: 'primary' | 'danger'; children?: React.ReactNode;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} description={description} size="sm"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant={tone} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      {children}
    </Dialog>
  );
}

type Toast = { id: string; title: string; description?: string; variant: 'success' | 'error' | 'info' };
const ToastContext = React.createContext<{ push: (toast: Omit<Toast, 'id'>) => void }>({ push: () => undefined });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const push = React.useCallback((toast: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((current) => [...current, { ...toast, id }]);
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 5000);
  }, []);
  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 bottom-20 z-[60] flex flex-col items-center gap-2 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end">
        {toasts.map((toast) => (
          <div key={toast.id} className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-white p-3.5 shadow-xl">
            <span className={cn('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-white', toast.variant === 'error' ? 'bg-danger' : toast.variant === 'success' ? 'bg-brand-500' : 'bg-navy-700')}>
              {toast.variant === 'error' ? <AlertCircle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1"><p className="text-sm font-bold text-ink">{toast.title}</p>{toast.description && <p className="mt-0.5 text-xs text-muted">{toast.description}</p>}</div>
            <button onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))} className="text-muted" aria-label="Dismiss"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return React.useContext(ToastContext);
}
