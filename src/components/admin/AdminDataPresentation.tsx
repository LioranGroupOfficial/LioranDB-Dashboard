'use client';

import { Check, Copy, Loader2, RefreshCw, SearchX, TriangleAlert, X } from 'lucide-react';
import { useState } from 'react';

export function AdminPageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="text-2xl font-bold tracking-tight text-[var(--text-strong)]">{title}</h1>{description ? <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--text-muted)]">{description}</p> : null}</div>{action}</div>;
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return <div className="space-y-4" aria-label="Loading"><div className="skeleton-ink h-7 w-56" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: Math.min(rows, 4) }, (_, index) => <div key={index} className="card h-28 animate-pulse" />)}</div><div className="card h-64 animate-pulse" /></div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="card flex items-start gap-3 border-[var(--border-strong)] p-5" role="alert"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" /><div className="min-w-0 flex-1"><h2 className="text-sm font-semibold text-[var(--text-strong)]">Unable to load this section</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">{message}</p></div>{onRetry ? <button type="button" onClick={onRetry} className="btn-secondary inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1.5 text-xs"><RefreshCw className="h-3.5 w-3.5" />Retry</button> : null}</div>;
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return <div className="card flex flex-col items-center justify-center px-6 py-12 text-center"><SearchX className="h-5 w-5 text-[var(--text-muted)]" /><h2 className="mt-3 text-sm font-semibold text-[var(--text-strong)]">{title}</h2>{description ? <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">{description}</p> : null}</div>;
}

export function MetricCard({ label, value, note, icon: Icon, href }: { label: string; value: React.ReactNode; note?: string; icon?: React.ComponentType<{ className?: string }>; href?: string }) {
  const content = <div className="card min-h-[122px] p-4"><div className="flex items-center justify-between gap-3 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]"><span>{label}</span>{Icon ? <Icon className="h-4 w-4 text-[var(--text-secondary)]" /> : null}</div><p className="mt-3 text-2xl font-bold tracking-tight text-[var(--text-strong)]">{value}</p>{note ? <p className="mt-1 text-[11px] text-[var(--text-muted)]">{note}</p> : null}</div>;
  return href ? <a href={href} className="block transition hover:-translate-y-px">{content}</a> : content;
}

export function StatusBadge({ value, tone }: { value: unknown; tone?: 'positive' | 'warning' | 'negative' | 'neutral' }) {
  const label = String(value ?? 'Unknown').replaceAll('_', ' ');
  const normalized = tone || (/active|healthy|running|available|success|paid|completed|enabled/i.test(label) ? 'positive' : /pending|degraded|quota|open|processing|provisioning/i.test(label) ? 'warning' : /failed|error|offline|unreachable|suspended|disabled|void/i.test(label) ? 'negative' : 'neutral');
  const classes = { positive: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300', warning: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300', negative: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300', neutral: 'border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-secondary)]' };
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${classes[normalized]}`}>{label}</span>;
}

export function ResourceUsageBar({ used, total, label = 'Usage' }: { used?: number; total?: number; label?: string }) {
  if (!Number.isFinite(used) || !Number.isFinite(total) || (total as number) <= 0) return <span className="text-xs text-[var(--text-muted)]">Unavailable</span>;
  const percent = Math.max(0, Math.min(100, Math.round(((used as number) / (total as number)) * 100)));
  return <div className="min-w-[150px]"><div className="mb-1 flex justify-between gap-3 text-[10px] text-[var(--text-muted)]"><span>{label}</span><span>{percent}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-soft)]"><div className={`h-full rounded-full ${percent >= 90 ? 'bg-red-500' : percent >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${percent}%` }} /></div></div>;
}

export function KeyValueDetails({ value, exclude = [] }: { value?: Record<string, unknown> | null; exclude?: string[] }) {
  if (!value || typeof value !== 'object') return <span className="text-xs text-[var(--text-muted)]">No additional details</span>;
  const entries = Object.entries(value).filter(([key]) => !exclude.includes(key));
  if (!entries.length) return <span className="text-xs text-[var(--text-muted)]">No additional details</span>;
  return <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">{entries.map(([key, item]) => <div key={key} className="min-w-0"><dt className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">{key.replaceAll('_', ' ')}</dt><dd className="mt-0.5 break-words text-xs text-[var(--text-secondary)]">{formatValue(item)}</dd></div>)}</dl>;
}

function formatValue(value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return <KeyValueDetails value={value as Record<string, unknown>} />;
  return String(value);
}

export function CopyableId({ value }: { value?: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-[var(--text-muted)]">—</span>;
  return <button type="button" className="inline-flex max-w-full items-center gap-1 font-mono text-[10px] text-[var(--text-muted)] hover:text-[var(--text-strong)]" title="Copy identifier" onClick={() => { void navigator.clipboard?.writeText(value); setCopied(true); window.setTimeout(() => setCopied(false), 1200); }}><span className="max-w-[180px] truncate">{value}</span>{copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}</button>;
}

export function RefreshButton({ onClick, busy = false }: { onClick: () => void; busy?: boolean }) {
  return <button type="button" onClick={onClick} disabled={busy} className="btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs"><RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />Refresh</button>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={title}><div className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5 shadow-xl"><div className="flex items-center justify-between border-b border-[var(--border)] pb-3"><h2 className="text-sm font-semibold text-[var(--text-strong)]">{title}</h2><button type="button" onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-strong)]" aria-label="Close"><X className="h-4 w-4" /></button></div><div className="pt-4">{children}</div></div></div>;
}

export function SavingLabel({ saving, children }: { saving: boolean; children: React.ReactNode }) { return saving ? <span className="inline-flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving…</span> : children; }
