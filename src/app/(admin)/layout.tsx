import type { Metadata } from 'next';
import { requireApiSession } from '@/lib/api/session';
import AdminShell from '@/components/layout/AdminShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    default: 'Admin Control Center',
    template: '%s — Admin | LioranDB',
  },
  description: 'LioranDB Infrastructure Administration & Provisioning Center',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireApiSession(['admin']);

  return (
    <AdminShell user={user}>
      {children}
    </AdminShell>
  );
}
