import type { Metadata } from 'next';
import { requireApiSession } from '@/lib/api/session';
import SupportShell from '@/components/layout/SupportShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: {
    default: 'Support Engineering Console',
    template: '%s — Support | LioranDB',
  },
  description: 'LioranDB Developer Support & Application Review Console',
  robots: { index: false, follow: false },
};

export default async function SupportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireApiSession(['admin', 'support']);

  return (
    <SupportShell user={user}>
      {children}
    </SupportShell>
  );
}
