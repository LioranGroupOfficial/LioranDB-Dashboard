import { Suspense } from 'react';
import { requireApiSession } from '@/lib/api/session';
import { CustomerDashboardSummaryWidgets, DashboardActions } from '@/components/dashboard/widgets/CustomerDashboardWidgets';
import { MetricCardsSkeleton } from '@/components/dashboard/skeletons';

export const metadata = { title: 'Dashboard Overview — LioranDB', description: 'Manage LioranDB managed database instances and usage billing.' };

export default async function DashboardPage() {
  await requireApiSession(['customer']);
  return <div className="mx-auto max-w-6xl space-y-8 pb-16"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><h1 className="text-2xl font-bold tracking-tight text-[var(--text-strong)] sm:text-3xl">Dashboard Overview</h1><p className="mt-1 text-xs text-[var(--text-muted)]">Manage databases, storage, and connections from one place.</p></div><DashboardActions /></div><Suspense fallback={<MetricCardsSkeleton />}><CustomerDashboardSummaryWidgets /></Suspense></div>;
}
