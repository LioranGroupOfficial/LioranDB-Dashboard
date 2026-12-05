'use client';
import { useEffect, useState } from 'react';
import { apiFetch, apiErrorMessage } from '@/lib/api/client';
import { useAuthLifecycle } from '@/lib/auth/lifecycle';
import AccountSettingsForm from './AccountSettingsForm';
import PasswordChangeForm from './PasswordChangeForm';
import NotificationList from './NotificationList';
import DeleteAccountSection from './DeleteAccountSection';
export default function AccountClientPage() {
  const { user } = useAuthLifecycle();
  const [data, setData] = useState<any | null>(null); const [error, setError] = useState('');
  useEffect(() => { let active = true; void Promise.all([apiFetch<any>('/api/customer/notifications', { cache: 'no-store' }), apiFetch<any>('/api/invoices', { cache: 'no-store' }), apiFetch<any>('/api/instances', { cache: 'no-store' }), apiFetch<any>('/api/billing/estimate', { cache: 'no-store' })]).then(([notifications, invoices, instances, estimate]) => { if (active) setData({ notifications: notifications.notifications || [], invoices: invoices.invoices || [], instances: instances.instances || [], estimate: estimate.estimate || {} }); }).catch((reason) => { if (active) setError(apiErrorMessage(reason, 'Account data is temporarily unavailable.')); }); return () => { active = false; }; }, []);
  if (error) return <div className="card p-6 text-sm" role="alert">{error}</div>;
  if (!data || !user) return <div className="card min-h-48 animate-pulse" aria-label="Loading account" />;
  const invoices = data.invoices; const instances = data.instances.filter((item: any) => !['TERMINATED', 'DELETED'].includes(item.status));
  return <div className="space-y-6"><div><h1 className="text-2xl font-normal font-serif text-[var(--text-primary)]">Account Settings</h1><p className="mt-1 text-xs text-[var(--text-secondary)]">Manage your developer profile, security credentials, and organization preferences</p></div><div className="card"><h2 className="label mb-4">Profile Information</h2><AccountSettingsForm initialData={{ email: user.email, role: user.role, profile: { fullName: '', company: '', phone: '', country: '' } }} /></div><div className="card"><h2 className="label mb-4">Security Credentials</h2><PasswordChangeForm /></div><div className="card"><h2 className="label mb-4">Recent Notifications</h2><NotificationList notifications={data.notifications.map((item: any) => ({ id: String(item._id || item.id), type: item.type, title: item.title, body: item.body, read: item.read, link: item.link, createdAt: item.createdAt }))} /></div><DeleteAccountSection unpaidInvoicesCount={invoices.filter((item: any) => ['OPEN', 'OVERDUE'].includes(item.status)).length} unpaidInvoicesTotalPaise={invoices.filter((item: any) => ['OPEN', 'OVERDUE'].includes(item.status)).reduce((sum: number, item: any) => sum + (item.totalPaise || 0), 0)} activeDatabasesCount={instances.length} activeDatabaseNames={instances.map((item: any) => item.name)} unbilledAccruedPaise={data.estimate.totalEstimatedPaise || 0} pendingPaymentsCount={0} pendingPaymentsTotal={0} /></div>;
}
