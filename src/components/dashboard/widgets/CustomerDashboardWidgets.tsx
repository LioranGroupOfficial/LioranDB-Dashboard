 'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Activity, AlertCircle, ArrowRight, Database, Receipt, Server, ShieldCheck, Plus, ExternalLink } from 'lucide-react';
import { apiFetch, apiErrorMessage, apiErrorReference } from '@/lib/api/client';
import type { CustomerDashboardSummary } from '@/lib/api/data';
import { formatPaiseToRupees, getPlan } from '@/lib/plans';
import { ErrorWidget, MetricCardsSkeleton } from '@/components/dashboard/skeletons';

function MetricCard({ label, value, note, icon: Icon }: { label: string; value: string | number; note: string; icon: typeof Server }) {
  return <div className="card min-h-[116px] p-5"><div className="mb-2 flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]"><span>{label}</span><Icon className="h-4 w-4 text-[var(--text-strong)]" /></div><div className="font-mono text-2xl font-bold text-[var(--text-strong)] sm:text-3xl">{value}</div><p className="mt-1 text-[11px] text-[var(--text-muted)]">{note}</p></div>;
}

function InstanceMetricWidget({ summary }: { summary: CustomerDashboardSummary }) {
  return <MetricCard label="Active Instances" value={summary.instanceCounts.active} note={`${summary.instanceCounts.total} total provisioned`} icon={Server} />;
}

function BillingMetricWidget({ summary }: { summary: CustomerDashboardSummary }) {
  return <MetricCard label="Current Month (Est.)" value={formatPaiseToRupees(summary.billingEstimate.totalEstimatedPaise || 0)} note="Usage accumulated this month" icon={Activity} />;
}

function InvoiceMetricWidget({ summary }: { summary: CustomerDashboardSummary }) {
  const { count, totalPaise } = summary.outstandingInvoices;
  return <MetricCard label="Unpaid Invoices" value={count} note={count ? `${formatPaiseToRupees(totalPaise)} outstanding` : 'Monthly billing cycles'} icon={Receipt} />;
}

function BackupMetricWidget({ summary }: { summary: CustomerDashboardSummary }) {
  return <MetricCard label="Managed Backups" value={summary.instanceCounts.backups} note="Protected database clusters" icon={ShieldCheck} />;
}

function UnpaidInvoiceBanner({ summary }: { summary: CustomerDashboardSummary }) {
  const { count, totalPaise } = summary.outstandingInvoices;
  if (!count) return null;
  return <div className="flex flex-col justify-between gap-3 rounded-[10px] border-2 border-[var(--hairline-strong)] bg-[var(--surface-card)] p-4 sm:flex-row sm:items-center"><div className="flex items-start gap-3"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-strong)]" /><div><h4 className="text-xs font-semibold text-[var(--text-strong)]">You have {count} unpaid invoice(s)</h4><p className="mt-0.5 text-xs text-[var(--text-secondary)]">Total outstanding: <strong>{formatPaiseToRupees(totalPaise)}</strong></p></div></div><Link href="/billing" className="btn-primary min-h-[36px] self-start px-3 py-1.5 text-xs sm:self-auto">View &amp; Pay Invoices <ArrowRight className="h-3.5 w-3.5" /></Link></div>;
}

function DatabaseListWidget({ summary }: { summary: CustomerDashboardSummary }) {
  const instances = summary.recentInstances;
  return <section className="space-y-4"><div className="flex items-center justify-between"><h2 className="text-lg font-bold text-[var(--text-strong)]">Your Database Instances</h2>{instances.length ? <Link href="/database" className="flex items-center gap-1 text-xs font-semibold text-[var(--text-strong)] hover:underline">View all instances <ArrowRight className="h-3.5 w-3.5" /></Link> : null}</div>{instances.length === 0 ? <div className="card space-y-3 p-8 text-center sm:p-10"><Database className="mx-auto h-8 w-8 text-[var(--text-strong)]" /><h3 className="text-base font-bold text-[var(--text-strong)]">No database instances deployed yet</h3><p className="mx-auto max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">Create a Free Shared database or request a dedicated deployment.</p><Link href="/database/create" className="btn-primary inline-flex"><Plus className="h-3.5 w-3.5" />Create Database</Link></div> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{instances.slice(0, 6).map((instance) => { const plan = getPlan(instance.planId); const shared = instance.type === 'shared' || instance.planId === 'free'; const id = String(instance._id || instance.id); return <div key={id} className="card flex min-h-[224px] flex-col justify-between space-y-4 p-5"><div><div className="mb-2 flex items-start justify-between gap-2"><h3 className="min-w-0 truncate text-base font-bold text-[var(--text-strong)]">{instance.name}</h3><span className="badge badge-default shrink-0">{instance.status}</span></div><div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]"><span className="badge badge-default">{shared ? 'FREE SHARED' : instance.planName || plan?.name || 'Dedicated'}</span>{shared ? <span>512 MiB quota</span> : <span>{formatPaiseToRupees(instance.hourlyRatePaise || plan?.hourlyRatePaise || 0)}/hr</span>}</div><div className="space-y-1.5 border-t border-[var(--border)] pt-3 text-xs"><div className="flex justify-between gap-3"><span className="text-[var(--text-muted)]">Endpoint</span><span className="truncate font-mono text-[11px]">{instance.host || '—'}:{instance.port || '—'}</span></div><div className="flex justify-between"><span className="text-[var(--text-muted)]">Deployment</span><span>{shared ? 'Shared pool' : 'Dedicated'}</span></div></div></div><div className="flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs"><span className="font-mono text-[11px] text-[var(--text-muted)]">{instance.createdAt ? new Date(instance.createdAt).toLocaleDateString('en-IN') : '—'}</span><Link href={`/database/${id}`} className="btn-secondary inline-flex min-h-[34px] gap-1.5 px-3 py-1 text-xs">Manage <ArrowRight className="h-3.5 w-3.5" /></Link></div></div>; })}</div>}</section>;
}

export function CustomerDashboardSummaryWidgets() {
  const [summary, setSummary] = useState<CustomerDashboardSummary | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let active = true;
    void apiFetch<{ success: boolean; summary: CustomerDashboardSummary }>('/api/customer/dashboard/summary', { cache: 'no-store' })
      .then((result) => { if (active) setSummary(result.summary); })
      .catch((requestError: unknown) => { if (active) setError(requestError); });
    return () => { active = false; };
  }, []);
  if (error) return <ErrorWidget message={`${apiErrorMessage(error, 'Dashboard summary is temporarily unavailable.')}${apiErrorReference(error)}`} />;
  if (!summary) return <MetricCardsSkeleton />;
  return <><UnpaidInvoiceBanner summary={summary} /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><InstanceMetricWidget summary={summary} /><BillingMetricWidget summary={summary} /><InvoiceMetricWidget summary={summary} /><BackupMetricWidget summary={summary} /></div><DatabaseListWidget summary={summary} /></>;
}

export function DashboardActions() { return <div className="flex items-center gap-2 self-start sm:self-auto"><Link href="/database/create" className="btn-primary"><Plus className="h-3.5 w-3.5" />Create Database</Link><a href="https://studio.liorandb.com" target="_blank" rel="noopener noreferrer" className="btn-secondary"><span>Open Studio</span><ExternalLink className="h-3.5 w-3.5" /></a></div>; }
