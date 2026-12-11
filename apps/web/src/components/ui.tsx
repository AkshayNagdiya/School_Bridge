import { ButtonHTMLAttributes, FormEvent, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Download, Inbox, Info, Loader2, Printer, X } from 'lucide-react';
import { downloadTableCsv, printPage, printTable } from '../lib/export';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-brand-600', className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
};

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }: ButtonProps) {
  const styles =
    variant === 'primary'
      ? 'btn-primary'
      : variant === 'secondary'
        ? 'btn-secondary'
        : variant === 'danger'
          ? 'btn-danger'
          : 'btn-ghost';
  const sizes = size === 'sm' ? 'px-3 py-1.5 text-xs' : size === 'lg' ? 'px-5 py-3 text-sm' : '';
  return (
    <button
      className={cn('btn', styles, sizes, className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function PrintButton({ label = 'Print', className }: { label?: string; className?: string }) {
  return (
    <Button variant="secondary" onClick={printPage} className={className}>
      <Printer className="h-4 w-4" /> {label}
    </Button>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn('input', props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn('input', props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn('input', props.className)} />;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs leading-5 text-ink-400">{hint}</p>}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('card', className)}>{children}</div>;
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900">{title}</h1>
        {subtitle && <p className="mt-2 text-sm leading-6 text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  trend,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  trend?: { value: string; positive?: boolean };
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-ink-100 bg-white p-5 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-lift">
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-brand-50 opacity-0 blur-2xl transition group-hover:opacity-100" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-ink-500">{label}</p>
          <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900">{value}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {trend && (
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', trend.positive === false ? 'bg-clay-50 text-clay-700' : 'bg-brand-50 text-brand-700')}>
                {trend.value}
              </span>
            )}
            {hint && <p className="text-xs text-ink-400">{hint}</p>}
          </div>
        </div>
        {icon && <div className="rounded-xl border border-brand-100 bg-brand-50 p-2.5 text-brand-700">{icon}</div>}
      </div>
    </div>
  );
}

function toneFor(status?: string): string {
  const s = (status || '').toUpperCase();
  if (['ACTIVE', 'PUBLISHED', 'PAID', 'CAPTURED', 'COMPLETED', 'HIRED', 'RESOLVED', 'APPROVED', 'DELIVERED', 'CONFIRMED', 'ACCEPTED'].includes(s))
    return 'bg-success-50 text-success-700 ring-1 ring-inset ring-success-100';
  if (['PENDING', 'PENDING_APPROVAL', 'DRAFT', 'SUBMITTED', 'IN_PRODUCTION', 'ISSUED', 'CREATED', 'REQUESTED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'ON_HOLD', 'PARTIALLY_PAID', 'QUOTED', 'REVIEWING'].includes(s))
    return 'bg-marigold-50 text-marigold-700 ring-1 ring-inset ring-marigold-200';
  if (['SENT', 'DISPATCHED', 'APPLIED', 'IN_PROGRESS', 'NEW', 'OPEN'].includes(s))
    return 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-100';
  if (['BLOCKED', 'REJECTED', 'CANCELLED', 'FAILED', 'EXPIRED', 'DISPUTED', 'WITHDRAWN', 'CLOSED'].includes(s))
    return 'bg-clay-50 text-clay-700 ring-1 ring-inset ring-clay-100';
  if (['FILLED', 'UNPUBLISHED', 'DISMISSED'].includes(s)) return 'bg-ink-100 text-ink-600';
  return 'bg-ink-100 text-ink-600';
}

export function Badge({ children, status, className }: { children?: ReactNode; status?: string; className?: string }) {
  return (
    <span className={cn('badge', toneFor(status ?? (typeof children === 'string' ? children : '')), className)}>
      {children ?? (status ? status.replace(/_/g, ' ') : '')}
    </span>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-white/60 px-6 py-16 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <Inbox className="h-5 w-5" />
      </div>
      <p className="mt-4 font-semibold text-ink-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-6 text-ink-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-clay-200 bg-clay-50 px-3.5 py-3 text-sm text-clay-700">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function InlineEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50/50 px-4 py-8 text-center text-sm text-ink-500">
      {children}
    </div>
  );
}

export function Alert({ tone = 'info', children }: { tone?: 'info' | 'success' | 'warning' | 'error'; children: ReactNode }) {
  const tones = {
    info: 'border-sky-200 bg-sky-50 text-sky-800',
    success: 'border-success-200 bg-success-50 text-success-800',
    warning: 'border-marigold-200 bg-marigold-50 text-marigold-800',
    error: 'border-clay-200 bg-clay-50 text-clay-700',
  } as const;
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'error' ? AlertCircle : Info;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm', tones[tone])}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      const focusable = panelRef.current?.querySelector<HTMLElement>('input, textarea, select, button, [href], [tabindex]:not([tabindex="-1"])');
      focusable?.focus();
    }, 0);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      restoreRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={cn('animate-fade-up w-full rounded-t-3xl bg-white shadow-lift sm:rounded-2xl', wide ? 'max-w-3xl' : 'max-w-lg')}
      >
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <h3 id="modal-title" className="font-display text-lg font-semibold text-ink-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700" aria-label="Close dialog">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[72vh] overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 rounded-b-2xl border-t border-ink-100 bg-ink-50/60 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function PromptModal({
  open,
  onClose,
  title,
  label,
  defaultValue = '',
  placeholder,
  confirmLabel = 'Confirm',
  multiline,
  required = true,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  multiline?: boolean;
  required?: boolean;
  onConfirm: (value: string) => void | Promise<void>;
}) {
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setValue(defaultValue);
      setError(null);
    }
  }, [open, defaultValue]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onConfirm(value.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button form="prompt-modal-form" type="submit" loading={busy} disabled={required && !value.trim()}>{confirmLabel}</Button>
        </>
      }
    >
      <form id="prompt-modal-form" onSubmit={submit} className="space-y-4">
        {error && <ErrorNote>{error}</ErrorNote>}
        <Field label={label}>
          {multiline ? (
            <Textarea rows={4} value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} />
          ) : (
            <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} />
          )}
        </Field>
      </form>
    </Modal>
  );
}

export function ConfirmModal({
  open,
  onClose,
  title,
  children,
  confirmLabel = 'Confirm',
  danger,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  async function run() {
    setError(null);
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="button" variant={danger ? 'danger' : 'primary'} loading={busy} onClick={run}>{confirmLabel}</Button>
        </>
      }
    >
      {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}
      <div className="text-sm leading-6 text-ink-600">{children}</div>
    </Modal>
  );
}

export function Pagination({
  page,
  total,
  limit,
  onChange,
}: {
  page: number;
  total: number;
  limit: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="mt-5 flex flex-col items-center justify-between gap-3 text-sm text-ink-500 sm:flex-row">
      <span>
        Page {page} of {pages} · {total} total
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function DataState({
  loading,
  error,
  isEmpty,
  emptyText = 'Nothing here yet',
  onRetry,
  children,
}: {
  loading?: boolean;
  error?: unknown;
  isEmpty?: boolean;
  emptyText?: string;
  onRetry?: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="space-y-3 rounded-2xl border border-ink-100 bg-white p-5" aria-busy="true" aria-live="polite">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-4/5" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="space-y-3">
        <ErrorNote>{error instanceof Error ? error.message : 'Failed to load data'}</ErrorNote>
        {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
      </div>
    );
  }
  if (isEmpty) return <EmptyState title={emptyText} />;
  return <>{children}</>;
}

export function Table({
  head,
  children,
  name,
  toolbar = true,
  actions,
}: {
  head: ReactNode[];
  children: ReactNode;
  name?: string;
  toolbar?: boolean;
  actions?: ReactNode;
}) {
  const tableRef = useRef<HTMLTableElement>(null);
  const title = name ?? (typeof head[0] === 'string' && head[0] ? head[0] : 'Records');
  const filename = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'schoolbridge'}-${new Date().toISOString().slice(0, 10)}.csv`;

  return (
    <div className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-soft">
      {toolbar && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 bg-ink-50/40 px-3 py-2">
          <p className="px-1 text-xs font-semibold text-ink-600">{title}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {actions}
            <button
              type="button"
              onClick={() => tableRef.current && downloadTableCsv(tableRef.current, filename)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-ink-500 transition hover:bg-white hover:text-brand-700 hover:shadow-soft"
              title="Download this table as CSV"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </button>
            <button
              type="button"
              onClick={() => tableRef.current && printTable(title, tableRef.current)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-ink-500 transition hover:bg-white hover:text-brand-700 hover:shadow-soft"
              title="Print this table"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </div>
        </div>
      )}
      <div className="overflow-x-auto">
        <table ref={tableRef} className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-ink-100 bg-ink-50/70 text-[11px] uppercase tracking-[0.12em] text-ink-500">
            <tr>
              {head.map((h, i) => (
                <th key={i} className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100/80">{children}</tbody>
        </table>
      </div>
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: 'left' | 'center';
  action?: ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', align === 'center' && 'sm:flex-col sm:items-center sm:text-center')}>
      <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center')}>
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 className="display-md text-ink-900">{title}</h2>
        {description && <p className="mt-3 text-sm leading-7 text-ink-500 sm:text-base">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-700 text-sm font-semibold text-white', className)}>
      {initials || 'SB'}
    </span>
  );
}

