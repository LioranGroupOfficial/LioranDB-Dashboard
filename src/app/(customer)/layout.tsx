import { requireApiSession } from '@/lib/api/session';
import CustomerShell from '@/components/layout/CustomerShell';

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await requireApiSession(['customer']);

  return (
    <CustomerShell
      email={sessionUser.email}
      userId={sessionUser.userId}
      stage={sessionUser.onboardingStage || 'ACTIVE'}
      role={sessionUser.role}
    >
      {children}
    </CustomerShell>
  );
}
