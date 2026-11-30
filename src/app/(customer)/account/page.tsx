import { requireApiSession } from '@/lib/api/session';
import { apiServerFetch } from '@/lib/api/server';
import AccountSettingsForm from '@/components/account/AccountSettingsForm';
import PasswordChangeForm from '@/components/account/PasswordChangeForm';
import NotificationList from '@/components/account/NotificationList';
import DeleteAccountSection from '@/components/account/DeleteAccountSection';
import { UserCog, Shield, Bell, FileCheck } from 'lucide-react';

export const metadata = { title: 'Account Settings' };

export default async function AccountPage() {
  const sessionUser = await requireApiSession(['customer']);
  const [{ notifications = [] }, { invoices = [] }, { instances = [] }, { estimate }] = await Promise.all([
    apiServerFetch<{ notifications?: Array<{ id?: string; _id?: string; type: string; title: string; body: string; read: boolean; link?: string; createdAt: string }> }>('/api/customer/notifications'),
    apiServerFetch<{ invoices?: Array<{ totalPaise?: number; status?: string }> }>('/api/invoices'),
    apiServerFetch<{ instances?: Array<{ name: string; status: string }> }>('/api/instances'),
    apiServerFetch<{ estimate: { totalEstimatedPaise?: number } }>('/api/billing/estimate'),
  ]);
  const activeDatabases = instances.filter((db) => db.status !== 'TERMINATED' && db.status !== 'DELETED');
  const unpaidInvoices = invoices.filter((invoice) => invoice.status === 'OPEN' || invoice.status === 'OVERDUE');
  const unpaidPayments: Array<{ amount: number }> = [];
  const acceptances: Array<{ id: string; policySlug: string; policyVersion: string; acceptedAt: string }> = [];

  const userData = {
    email: sessionUser.email,
    role: sessionUser.role,
    emailVerified: sessionUser.emailVerified,
    onboardingStage: sessionUser.onboardingStage,
    profile: {
      fullName: '',
      company: '',
      phone: '',
      country: '',
    },
  };

  const notificationList = notifications.map((n) => ({
    id: String(n._id || n.id),
    type: n.type,
    title: n.title,
    body: n.body,
    read: n.read,
    link: n.link,
    createdAt: new Date(n.createdAt).toISOString(),
  }));

  const acceptanceList = acceptances.map((a) => ({
    id: a.id,
    policySlug: a.policySlug,
    policyVersion: a.policyVersion,
    acceptedAt: new Date(a.acceptedAt).toISOString(),
  }));

  const unpaidInvoicesTotalPaise = unpaidInvoices.reduce(
    (acc, inv) => acc + (inv.totalPaise || 0),
    0
  );
  const activeDatabaseNames = activeDatabases.map((db) => db.name);
  const unbilledAccruedPaise = estimate.totalEstimatedPaise || 0;
  const pendingPaymentsTotal = unpaidPayments.reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-normal font-serif text-[var(--text-primary)] tracking-tight">Account Settings</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Manage your developer profile, security credentials, and organization preferences
        </p>
      </div>

      {/* Profile form */}
      <div className="card">
        <h2 className="text-xs font-semibold text-[var(--muted)] mb-4 uppercase tracking-wider flex items-center gap-1.5">
          <UserCog className="w-3.5 h-3.5 text-[var(--primary)]" />
          Profile Information
        </h2>
        <AccountSettingsForm initialData={userData} />
      </div>

      {/* Password change form */}
      <div className="card">
        <h2 className="text-xs font-semibold text-[var(--muted)] mb-4 uppercase tracking-wider flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-[var(--primary)]" />
          Security Credentials
        </h2>
        <PasswordChangeForm />
      </div>

      {/* Notifications */}
      <div className="card">
        <h2 className="text-xs font-semibold text-[var(--muted)] mb-4 uppercase tracking-wider flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5 text-[var(--primary)]" />
          Recent Notifications
        </h2>
        <NotificationList notifications={notificationList} />
      </div>

      {/* Accepted Agreements */}
      {acceptanceList.length > 0 && (
        <div className="card">
          <h2 className="text-xs font-semibold text-[var(--muted)] mb-4 uppercase tracking-wider flex items-center gap-1.5">
            <FileCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
            Accepted Legal Agreements
          </h2>
          <div className="space-y-2">
            {acceptanceList.map((a) => (
              <div key={a.id} className="flex justify-between items-center py-2 border-b border-[var(--border)] text-xs">
                <div>
                  <span className="font-medium text-[var(--text-primary)]">{a.policySlug}</span>
                  <span className="text-[10px] text-[var(--muted)] font-mono ml-2">v{a.policyVersion}</span>
                </div>
                <span className="text-[10px] text-[var(--muted)]">
                  Accepted on {new Date(a.acceptedAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Danger Zone: Delete Account */}
      <DeleteAccountSection
        unpaidInvoicesCount={unpaidInvoices.length}
        unpaidInvoicesTotalPaise={unpaidInvoicesTotalPaise}
        activeDatabasesCount={activeDatabases.length}
        activeDatabaseNames={activeDatabaseNames}
        unbilledAccruedPaise={unbilledAccruedPaise}
        pendingPaymentsCount={unpaidPayments.length}
        pendingPaymentsTotal={pendingPaymentsTotal}
      />
    </div>
  );
}
