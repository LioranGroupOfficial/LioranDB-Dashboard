'use client';

import { useEffect } from 'react';
import { markAuthenticated } from '@/lib/auth/lifecycle';
import type { ApiSessionUser } from '@/lib/api/types';

export default function AuthLifecycleHydrator({ user }: { user: ApiSessionUser }) {
  useEffect(() => {
    markAuthenticated(user);
  }, [user.userId, user.email, user.role, user.emailVerified, user.accountVerified, user.onboardingStage]);

  return null;
}
