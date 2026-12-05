'use client';

import { useEffect, useState } from 'react';
import { apiErrorMessage, apiFetch } from '@/lib/api/client';
import AdminCustomersClient from '@/app/(admin)/admin/customers/AdminCustomersClient';
import AdminDatabasesClient from '@/app/(admin)/admin/databases/AdminDatabasesClient';
import AdminHostingClient from '@/app/(admin)/admin/hosting/AdminHostingClient';
import AdminBillingClient from '@/app/(admin)/admin/billing/AdminBillingClient';
import CouponManagerClient from '@/app/(admin)/admin/coupons/CouponManagerClient';

export type ClientRouteView = 'json' | 'customers' | 'databases' | 'hosting' | 'billing' | 'coupons';

function renderView(view: ClientRouteView, data: any): React.ReactNode {
  switch (view) {
    case 'customers':
      return <AdminCustomersClient customers={data.customers || []} />;
    case 'databases':
      return <AdminDatabasesClient initialDatabases={data.databases || []} />;
    case 'hosting':
      return <AdminHostingClient initialNodes={data.nodes || []} />;
    case 'billing':
      return (
        <AdminBillingClient
          initialInvoices={data.invoices || []}
          initialLiveUsage={data.usage || []}
          customers={(data.usage || []).map((item: any) => ({
            _id: String(item.customerId),
            email: item.customerEmail,
            name: item.customerName,
          }))}
        />
      );
    case 'coupons':
      return (
        <CouponManagerClient
          initialCoupons={(data.coupons || []).map((coupon: any) => ({
            ...coupon,
            _id: String(coupon._id || coupon.id),
            enabled: Boolean(coupon.enabled),
            scope: coupon.scope || 'ALL',
            planIds: coupon.planIds || [],
            expiresAt: coupon.expiresAt || null,
            maxRedemptions: coupon.maxRedemptions || null,
            redemptionCount: coupon.redemptionCount || 0,
            createdAt: coupon.createdAt || new Date().toISOString(),
          }))}
        />
      );
    default:
      return <pre className="card overflow-auto p-5 text-xs">{JSON.stringify(data, null, 2)}</pre>;
  }
}

export default function ClientRouteLoader<T>({
  path,
  title,
  description,
  view = 'json',
}: {
  path: string;
  title: string;
  description?: string;
  view?: ClientRouteView;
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
  if (error) return <section className="card space-y-2 p-6" role="alert"><h1 className="text-lg font-semibold">{title}</h1><p className="text-sm text-[var(--text-secondary)]">{error}</p><button className="btn-secondary mt-2" onClick={() => window.location.reload()}>Try again</button></section>;
  if (!data) return <section className="card min-h-48 animate-pulse" aria-label={`Loading ${title}`} />;
  return <section className="space-y-4"><div><h1 className="text-2xl font-bold text-[var(--text-strong)]">{title}</h1>{description ? <p className="mt-1 text-xs text-[var(--text-muted)]">{description}</p> : null}</div>{renderView(view, data)}</section>;
}
