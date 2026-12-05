'use client';

import type { ApiSessionUser } from '@/lib/api/types';

export default function AuthLifecycleHydrator({ user }: { user: ApiSessionUser }) {
  void user;
  return null;
}
