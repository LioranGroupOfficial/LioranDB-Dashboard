'use client';

import Link from 'next/link';
import { Activity, ArrowLeft, BookOpen, Clock, CreditCard, ShieldCheck, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiErrorMessage, apiFetch } from '@/lib/api/client';
import type { ApiInstance } from '@/lib/api/data';
import { getPlan, formatPaiseToRupees } from '@/lib/plans';
import DatabaseCredentials from '@/components/database/DatabaseCredentials';
import OpenStudioButton from '@/components/database/OpenStudioButton';
import DatabaseMigration from '@/components/database/DatabaseMigration';
import DatabaseUsersManager from '@/components/database/DatabaseUsersManager';
import CancelInstanceModal from '@/components/database/CancelInstanceModal';
import SharedStorageWidget from '@/components/customer/SharedStorageWidget';
import SharedCredentialRotationButton from '@/components/customer/SharedCredentialRotationButton';
import InstanceMetrics from '@/components/customer/InstanceMetrics';

type DetailInstance = ApiInstance & { usage?: { billableHours?: number; totalPaise?: number } };

export default function InstanceDetailsContent({ id }: { id: string }) {
  const [instance, setInstance] = useState<DetailInstance | null>(null);
  const [users, setUsers] = useState<Array<{ userId?: string; username: string; role?: string; status?: string; password?: string; createdAt: string }>>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void apiFetch<{ instance: DetailInstance }>(`/api/instances/${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then(async (response) => {
        if (!active) return;
        const credentials = await apiFetch<{ connectionUri?: string; connectionReady?: boolean; host?: string; port?: number; databaseName?: string; username?: string }>(
          `/api/instances/${encodeURIComponent(String(response.instance?._id || response.instance?.id || id))}/credentials`,
          { method: 'POST', cache: 'no-store', headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' } },
        ).catch(() => null);
        setInstance({
          ...response.instance,
          connectionUri: credentials?.connectionUri || null,
          connectionReady: credentials?.connectionReady === true,
          host: credentials?.host || response.instance.host,
          port: credentials?.port || response.instance.port,
          databaseName: credentials?.databaseName || response.instance.databaseName,
          username: credentials?.username || response.instance.username,
        });
        const instanceId = String(response.instance?._id || response.instance?.id || id);
        const userResponse = await apiFetch<{ users?: Array<{ userId?: string; username: string; role?: string; status?: string; password?: string; createdAt?: string }> }>(`/api/instances/${encodeURIComponent(instanceId)}/users`, { cache: 'no-store' });
        if (active) setUsers((userResponse.users || []).map((user) => ({ ...user, createdAt: user.createdAt || '' })));
      })
      .catch((requestError: unknown) => {
        if (active) setError(apiErrorMessage(requestError, 'This database could not be loaded.'));
      });
    return () => { active = false; };
  }, [id]);

  if (error) return <div className="card p-6 text-sm" role="alert">{error}</div>;
  if (!instance) return <div className="card min-h-48 animate-pulse" aria-label="Loading database" />;

  const instanceId = String(instance._id || instance.id || id);
  const plan = getPlan(instance.planId);
  const hourlyRatePaise = instance.hourlyRatePaise || plan?.hourlyRatePaise || 0;
  const discount = instance.couponDiscountPercentage || 0;
  const usage = instance.usage || { billableHours: 0, totalPaise: 0 };
  const shared = instance.type === 'shared';
  const sharedTenantId = instance.sharedTenantId || instance.providerDeploymentId;
  const sharedMappingComplete = !shared || Boolean(sharedTenantId && instance.hostingNodeId);
  const dbData = {
    id: instanceId,
    name: instance.name,
    status: instance.status,
    serverHealth: instance.serverHealth,
    host: instance.host || '',
    port: instance.port || 0,
    databaseName: instance.databaseName || '',
    username: instance.username || '',
    connectionUri: instance.connectionUri || null,
    connectionReady: instance.connectionReady,
    planId: instance.planId,
    billingStartedAt: instance.billingStartedAt,
    provisionedAt: instance.provisionedAt,
  };

  return <div className="mx-auto max-w-5xl space-y-6 pb-16">
    <Link href="/database" className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-strong)]"><ArrowLeft className="h-3.5 w-3.5" />Back to Database Instances</Link>
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><div className="flex items-center gap-3"><h1 className="break-all text-2xl font-bold tracking-tight text-[var(--text-strong)] sm:text-3xl">{instance.name}</h1><span className="badge badge-default">{instance.status}</span></div><p className="mt-1 text-xs text-[var(--text-muted)]">{instance.planName || plan?.name || instance.planId || 'Plan unavailable'} Plan - {shared ? 'Shared' : 'Dedicated'} deployment - {instance.region || 'Region unavailable'}</p></div><div className="flex flex-wrap gap-2"><a href="https://docs.liorandb.com/docs/driver/overview" target="_blank" rel="noopener noreferrer" className="btn-secondary text-xs"><BookOpen className="h-3.5 w-3.5" />Developer Docs</a><OpenStudioButton db={dbData} className="btn-secondary text-xs" /><Link href="/billing" className="btn-secondary text-xs"><CreditCard className="h-3.5 w-3.5" />Billing</Link></div></div>
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4"><div className="card p-4"><p className="label"><CreditCard className="mr-1 inline h-3.5 w-3.5" />Hourly Rate</p><p className="mt-1 font-mono text-lg font-bold">{shared ? 'Free' : `${formatPaiseToRupees(Math.round(hourlyRatePaise * (1 - discount / 100)))}/hr`}</p></div><div className="card p-4"><p className="label"><Clock className="mr-1 inline h-3.5 w-3.5" />Current Usage</p><p className="mt-1 font-mono text-lg font-bold">{(usage.billableHours || 0).toFixed(1)} hrs</p></div><div className="card p-4"><p className="label"><Activity className="mr-1 inline h-3.5 w-3.5" />Estimated Cost</p><p className="mt-1 font-mono text-lg font-bold">{shared ? '₹0' : formatPaiseToRupees(usage.totalPaise || 0)}</p></div><div className="card p-4"><p className="label"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" />Deployment</p><p className="mt-1 font-mono text-lg font-bold">{shared ? 'Shared pool' : 'Dedicated'}</p></div></div>
    {shared && !sharedMappingComplete ? <div role="status" className="border-2 border-amber-400/40 bg-amber-400/10 p-4 text-xs text-[var(--text-secondary)]"><p className="font-semibold text-[var(--text-strong)]">Shared allocation needs attention</p><p className="mt-1">The tenant mapping is incomplete, so Studio and storage details are temporarily unavailable. No tenant or database was recreated automatically. Please contact support.</p></div> : null}
    {shared && sharedTenantId ? <div className="grid gap-4 md:grid-cols-2"><SharedStorageWidget allocationId={instanceId} /><div className="card min-h-[164px] space-y-3 p-5"><p className="label">Credential management</p><p className="text-xs text-[var(--text-muted)]">Rotate the tenant allocation credentials when needed. Studio can create multiple logical databases inside this allocation; all use the shared 512 MiB quota.</p><SharedCredentialRotationButton allocationId={instanceId} /></div></div> : null}
    {instance.couponCode ? <div className="flex items-center gap-2 border-2 border-[var(--hairline-strong)] p-3.5 text-xs"><Tag className="h-4 w-4" />Promo discount <strong>{instance.couponDiscountPercentage}% OFF</strong> applied ({instance.couponCode}).</div> : null}
    <DatabaseCredentials key={dbData.id} db={dbData} />
    <InstanceMetrics instanceId={instanceId} status={instance.status} />
    <DatabaseMigration />
    <DatabaseUsersManager instanceId={instanceId} initialUsers={users} instanceStatus={instance.status} isFreeShared={instance.planId === 'free'} />
    {instance.status !== 'TERMINATED' && instance.status !== 'DELETED' ? <div className="card space-y-4 border-2 border-[var(--border)] p-6"><h2 className="text-sm font-bold uppercase tracking-wider">Danger Zone</h2><p className="text-xs text-[var(--text-secondary)]">Terminating this database stops usage accumulation and erases stored documents.</p><CancelInstanceModal instanceId={instanceId} instanceName={instance.name} /></div> : null}
  </div>;
}
