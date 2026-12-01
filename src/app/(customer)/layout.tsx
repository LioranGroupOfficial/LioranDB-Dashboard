import { requireApiSession } from '@/lib/api/session';
import CustomerShell from '@/components/layout/CustomerShell';

export const dynamic = 'force-dynamic';

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await requireApiSession(['customer']);

  return (
    <CustomerShell user={sessionUser}>
      {children}
    </CustomerShell>
  );
}
