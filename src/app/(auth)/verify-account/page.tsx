'use client';

import { useAuthLifecycle } from '@/lib/auth/lifecycle';
import VerifyAccountClient from './VerifyAccountClient';

export default function VerifyAccountPage() {
  const { status, user } = useAuthLifecycle();
  if (status !== 'authenticated' || !user) return <div className="h-32 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface-card)]" aria-label="Loading" />;
  return <VerifyAccountClient userEmail={user.email} isEmailVerified={user.emailVerified} />;
}
