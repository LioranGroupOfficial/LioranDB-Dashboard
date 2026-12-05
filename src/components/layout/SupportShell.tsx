'use client';

import { useState } from 'react';
import SupportSidebar from '@/components/layout/SupportSidebar';
import AdminHeader from '@/components/layout/AdminHeader';
import AuthLifecycleHydrator from '@/components/auth/AuthLifecycleHydrator';
import type { ApiSessionUser } from '@/lib/api/types';
import { useAuthLifecycle } from '@/lib/auth/lifecycle';

interface Props {
  children: React.ReactNode;
}

export default function SupportShell({ children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuthLifecycle();
  if (!user) return null;

  return (
    <div className="h-screen h-[100dvh] w-screen overflow-hidden flex flex-row bg-[var(--background)]">
      <AuthLifecycleHydrator user={user} />
      <SupportSidebar
        email={user.email}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className="flex-1 flex flex-col h-screen h-[100dvh] min-w-0 overflow-hidden">
        <AdminHeader
          email={user.email}
          onMenuToggle={() => setMobileOpen((prev) => !prev)}
        />
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-6 max-w-7xl mx-auto w-full min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}

