import { requireApiSession } from '@/lib/api/session';
import { redirect } from 'next/navigation';
import VerifyAccountClient from './VerifyAccountClient';

export const metadata = {
  title: 'Verify Account — LCS',
  description: 'Complete one-time ₹30 account verification payment to activate your LCS account.',
};

export const dynamic = 'force-dynamic';

export default async function VerifyAccountPage() {
  const sessionUser = await requireApiSession(undefined, false);
  if (sessionUser.accountVerified) {
    redirect('/dashboard');
  }

  return (
    <VerifyAccountClient
      userEmail={sessionUser.email}
      isEmailVerified={sessionUser.emailVerified}
    />
  );
}
