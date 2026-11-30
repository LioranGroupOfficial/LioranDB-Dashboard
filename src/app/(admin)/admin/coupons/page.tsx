import React from 'react';
import { requireApiSession } from '@/lib/api/session';
import { apiServerFetch } from '@/lib/api/server';
import CouponManagerClient, { AdminCouponItem } from './CouponManagerClient';

export const metadata = { title: 'Coupons — Admin' };

export default async function AdminCouponsPage() {
  await requireApiSession(['admin']);
  const { coupons = [] } = await apiServerFetch<{ coupons?: Array<{ _id?: string; id?: string; code: string; discountPercentage: number; enabled?: boolean; scope?: string; planIds?: string[]; expiresAt?: string; maxRedemptions?: number; redemptionCount?: number; createdAt?: string }> }>('/api/admin/coupons');

  const formatted: AdminCouponItem[] = coupons.map((c) => ({
    _id: String(c._id || c.id),
    code: c.code,
    discountPercentage: c.discountPercentage,
    enabled: Boolean(c.enabled),
    scope: c.scope || 'ALL',
    planIds: c.planIds || [],
    expiresAt: c.expiresAt ? new Date(c.expiresAt).toISOString() : null,
    maxRedemptions: c.maxRedemptions || null,
    redemptionCount: c.redemptionCount || 0,
    createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : new Date().toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-strong)] tracking-tight">Coupon Management</h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Create and manage promotional discount coupons for database instances and plans.
        </p>
      </div>

      <CouponManagerClient initialCoupons={formatted} />
    </div>
  );
}
