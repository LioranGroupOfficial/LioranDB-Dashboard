'use client';

import { useEffect, useState } from 'react';
import { apiErrorMessage, apiFetch } from '@/lib/api/client';
import AdminCustomersClient from '@/app/(admin)/admin/customers/AdminCustomersClient';
import AdminDatabasesClient from '@/app/(admin)/admin/databases/AdminDatabasesClient';
import AdminHostingClient from '@/app/(admin)/admin/hosting/AdminHostingClient';
import AdminBillingClient, { type CustomerOption } from '@/app/(admin)/admin/billing/AdminBillingClient';
import CouponManagerClient, { type AdminCouponItem } from '@/app/(admin)/admin/coupons/CouponManagerClient';
import AdminDatabaseDetailClient, { type DatabaseDetailData } from '@/app/(admin)/admin/databases/[id]/AdminDatabaseDetailClient';
import { AdminPageHeader, EmptyState, ErrorState, LoadingSkeleton, MetricCard, StatusBadge, CopyableId, ResourceUsageBar } from '@/components/admin/AdminDataPresentation';
import { Activity, Database, FileText, HardDrive, LifeBuoy, Receipt, Server, Users } from 'lucide-react';

export type ClientRouteView = 'customers' | 'databases' | 'hosting' | 'billing' | 'coupons' | 'database-detail' | 'support-list' | 'support-detail' | 'usage' | 'customer-detail' | 'tenant-detail';

type Row = Record<string, unknown>;

function rows(value: unknown, keys: string[]): Row[] {
  if (Array.isArray(value)) return value.filter((item): item is Row => Boolean(item && typeof item === 'object'));
  for (const key of keys) {
    const candidate = value && typeof value === 'object' ? (value as Row)[key] : undefined;
    if (Array.isArray(candidate)) return candidate.filter((item): item is Row => Boolean(item && typeof item === 'object'));
  }
  return [];
}

function text(value: unknown, fallback = 'Unavailable'): string {
  return value === null || value === undefined || value === '' ? fallback : String(value);
}

function date(value: unknown): string {
  if (!value) return 'Unavailable';
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? 'Unavailable' : parsed.toLocaleString('en-IN');
}

function Field({ label, value, copy }: { label: string; value: unknown; copy?: boolean }) {
  const content = text(value);
  return <div className="min-w-0"><dt className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">{label}</dt><dd className="mt-1 break-words text-xs text-[var(--text-secondary)]">{copy ? <CopyableId value={value ? String(value) : null} /> : content}</dd></div>;
}

function ListView({ title, description, items, empty, columns }: { title: string; description?: string; items: Row[]; empty: string; columns: Array<[string, (item: Row) => React.ReactNode]> }) {
  return <div className="space-y-5"><AdminPageHeader title={title} description={description} />{items.length === 0 ? <EmptyState title={empty} /> : <section className="card overflow-x-auto p-0"><table className="w-full min-w-[680px] text-left text-xs"><thead className="border-b border-[var(--border)] bg-[var(--surface-soft)] text-[10px] uppercase tracking-wide text-[var(--text-muted)]"><tr>{columns.map(([label]) => <th key={label} className="px-5 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-[var(--border)]">{items.map((item, index) => <tr key={text(item._id || item.id, String(index))} className="align-top hover:bg-[var(--surface-soft)]">{columns.map(([label, render]) => <td key={label} className="px-5 py-4">{render(item)}</td>)}</tr>)}</tbody></table></section>}</div>;
}

function SupportList({ data }: { data: unknown }) {
  const items = rows(data, ['tickets', 'data']);
  return <ListView title="Support queue" description="Review customer requests and their current response status." items={items} empty="No support tickets returned" columns={[
    ['Ticket', (item) => <><span className="font-semibold text-[var(--text-strong)]">{text(item.subject, 'Untitled request')}</span><span className="mt-1 block font-mono text-[10px] text-[var(--text-muted)]">{text(item.ticketNumber || item._id || item.id)}</span></>],
    ['Customer', (item) => text((item.customer as Row | undefined)?.email || item.customerEmail || item.email)],
    ['Priority', (item) => <StatusBadge value={item.priority || 'Normal'} />],
    ['Status', (item) => <StatusBadge value={item.status || 'OPEN'} />],
    ['Created', (item) => date(item.createdAt || item.created_at)],
  ]} />;
}

function SupportDetail({ data }: { data: unknown }) {
  const source = ((data && typeof data === 'object' && ((data as Row).ticket || (data as Row).data)) || data) as Row;
  const messages = rows(data, ['messages']);
  return <div className="space-y-5"><AdminPageHeader title={text(source.subject, 'Support ticket')} description="Ticket details and conversation history." /><section className="card p-5"><dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Field label="Ticket ID" value={source.ticketNumber || source._id || source.id} copy /><Field label="Status" value={source.status} /><Field label="Priority" value={source.priority} /><Field label="Created" value={date(source.createdAt || source.created_at)} /></dl><div className="mt-5 border-t border-[var(--border)] pt-4"><p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Description</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--text-secondary)]">{text(source.description, 'No description provided.')}</p></div></section><section className="space-y-3"><h2 className="text-sm font-semibold text-[var(--text-strong)]">Conversation</h2>{messages.length ? messages.map((message, index) => <article key={text(message._id || message.id, String(index))} className="card p-4"><div className="flex justify-between gap-3 text-xs"><span className="font-semibold text-[var(--text-strong)]">{text(message.authorRole, 'Participant')}</span><span className="font-mono text-[10px] text-[var(--text-muted)]">{date(message.createdAt)}</span></div><p className="mt-3 whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{text(message.body, 'Empty message')}</p></article>) : <EmptyState title="No replies yet" description="The ticket has no conversation messages returned." />}</section></div>;
}

function CustomerDetail({ data }: { data: unknown }) {
  const customer = ((data && typeof data === 'object' && ((data as Row).customer || (data as Row).user || (data as Row).data)) || data) as Row;
  const databases = rows(data, ['databases', 'instances']);
  return <div className="space-y-5"><AdminPageHeader title={text(customer.fullName || customer.name, 'Customer details')} description="Account identity, verification, and database ownership." /><section className="card p-5"><dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Field label="Customer ID" value={customer._id || customer.id || customer.userId} copy /><Field label="Email" value={customer.email} /><Field label="Email verification" value={customer.emailVerified ? 'Verified' : 'Pending'} /><Field label="Created" value={date(customer.createdAt)} /></dl></section><ListView title="Customer databases" items={databases} empty="No databases returned for this customer" columns={[["Database", (item) => text(item.name || item.databaseName)], ["Status", (item) => <StatusBadge value={item.status} />], ["Plan", (item) => text(item.planName || item.planId)], ["Created", (item) => date(item.createdAt)]]} /></div>;
}

function UsageView({ data }: { data: unknown }) {
  const source = (data && typeof data === 'object' ? data as Row : {});
  const records = rows(data, ['usage', 'items', 'estimates']);
  return <div className="space-y-5"><AdminPageHeader title="Usage & hours" description="Billing utilization returned by the current billing cycle." /><div className="grid gap-4 sm:grid-cols-3"><MetricCard label="Billable hours" value={text(source.billableHours || source.billable_hours)} icon={Activity} /><MetricCard label="Estimated total" value={text(source.totalPaise || source.total_paise)} icon={Receipt} /><MetricCard label="Records" value={records.length} icon={FileText} /></div>{records.length ? <ListView title="Usage records" items={records} empty="No usage records" columns={[["Database", (item) => text(item.databaseName || item.name)], ["Hours", (item) => text(item.billableHours || item.billable_hours)], ["Amount", (item) => text(item.totalPaise || item.total_paise)], ["Period", (item) => date(item.periodStart || item.createdAt)]]} /> : <EmptyState title="No usage records returned" description="The billing API did not return historical usage rows." />}</div>;
}

function TenantDetail({ data }: { data: unknown }) {
  const tenant = ((data && typeof data === 'object' && ((data as Row).tenant || (data as Row).data)) || data) as Row;
  const used = Number(tenant.storageUsedBytes || tenant.storage_used_bytes);
  const total = Number(tenant.storageQuotaBytes || tenant.storage_quota_bytes);
  return <div className="space-y-5"><AdminPageHeader title={text(tenant.databaseName || tenant.database_name, 'Shared hosting tenant')} description="Allocation metadata and live resource availability." /><section className="card p-5"><dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Field label="Tenant ID" value={tenant._id || tenant.id} copy /><Field label="Owner" value={tenant.externalOwnerId || tenant.external_owner_id} copy /><Field label="Status" value={tenant.status} /><Field label="Created" value={date(tenant.createdAt || tenant.created_at)} /></dl><div className="mt-5 border-t border-[var(--border)] pt-4"><div className="flex items-center justify-between text-xs"><span className="text-[var(--text-muted)]">Storage allocation</span><span className="font-mono text-[var(--text-secondary)]">{Number.isFinite(used) && Number.isFinite(total) ? `${used} / ${total}` : 'Unavailable'}</span></div><div className="mt-2"><ResourceUsageBar used={Number.isFinite(used) ? used : undefined} total={Number.isFinite(total) ? total : undefined} label="Quota" /></div></div></section></div>;
}

function renderView(view: ClientRouteView, data: unknown): React.ReactNode {
  const source = (data && typeof data === 'object' ? data as Row : {});
  switch (view) {
    case 'customers':
      return <AdminCustomersClient customers={(source.customers || []) as never[]} />;
    case 'databases':
      return <AdminDatabasesClient initialDatabases={(source.databases || []) as never[]} />;
    case 'hosting':
      return <AdminHostingClient initialNodes={(source.nodes || []) as never[]} />;
    case 'billing':
      return (
        <AdminBillingClient
          initialInvoices={(source.invoices || []) as never[]}
          initialLiveUsage={(source.usage || []) as never[]}
          customers={((source.usage || []) as Row[]).map((item): CustomerOption => ({
            _id: String(item.customerId),
            email: text(item.customerEmail, 'Email unavailable'),
            name: text(item.customerName, 'Customer'),
          }))}
        />
      );
    case 'coupons':
      return (
        <CouponManagerClient
        initialCoupons={((source.coupons || []) as Row[]).map((coupon): AdminCouponItem => ({
            ...coupon,
            _id: String(coupon._id || coupon.id),
            code: text(coupon.code, 'Unnamed coupon'),
            discountPercentage: Number(coupon.discountPercentage || 0),
            enabled: Boolean(coupon.enabled),
            scope: text(coupon.scope, 'ALL'),
            planIds: Array.isArray(coupon.planIds) ? coupon.planIds.map(String) : [],
            expiresAt: coupon.expiresAt ? String(coupon.expiresAt) : null,
            maxRedemptions: coupon.maxRedemptions == null ? null : Number(coupon.maxRedemptions),
            redemptionCount: Number(coupon.redemptionCount || 0),
            createdAt: coupon.createdAt ? String(coupon.createdAt) : new Date().toISOString(),
          }))}
        />
      );
    case 'database-detail': {
      const raw = (source.database || source) as Partial<DatabaseDetailData>;
      const detail = { ...raw, databaseUsers: raw.databaseUsers || [], auditLogs: raw.auditLogs || [], serverStatus: { status: 'UNKNOWN', version: 'Unavailable', uptimeSeconds: 0, storageBytes: 0, ...(raw.serverStatus || {}) }, estimate: { periodStart: '', periodEnd: '', billableSeconds: 0, billableHours: 0, computeChargesPaise: 0, backupChargesPaise: 0, totalPaise: 0, ...(raw.estimate || {}) } } as DatabaseDetailData;
      return <AdminDatabaseDetailClient initialData={detail} />;
    }
    case 'support-list': return <SupportList data={data} />;
    case 'support-detail': return <SupportDetail data={data} />;
    case 'usage': return <UsageView data={data} />;
    case 'customer-detail': return <CustomerDetail data={data} />;
    case 'tenant-detail': return <TenantDetail data={data} />;
  }
}

export default function ClientRouteLoader<T>({
  path,
  title,
  description,
  view,
}: {
  path: string;
  title: string;
  description?: string;
  view: ClientRouteView;
}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void apiFetch<T>(path, { cache: 'no-store' })
      .then((value) => { if (active) setData(value); })
      .catch((reason) => { if (active) setError(apiErrorMessage(reason, 'This information is temporarily unavailable.')); });
    return () => { active = false; };
  }, [path]);
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!data) return <LoadingSkeleton rows={3} />;
  return <section className="space-y-4"><div><h1 className="text-2xl font-bold text-[var(--text-strong)]">{title}</h1>{description ? <p className="mt-1 text-xs text-[var(--text-muted)]">{description}</p> : null}</div>{renderView(view, data)}</section>;
}
