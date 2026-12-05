'use client';

import { useState } from 'react';
import AdminSidebar from '@/components/layout/AdminSidebar';
import AdminHeader from '@/components/layout/AdminHeader';
import type { ApiSessionUser } from '@/lib/api/types';
import { useAuthLifecycle } from '@/lib/auth/lifecycle';

interface Props {
  children: React.ReactNode;
}

export default function AdminShell({ children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const auth = useAuthLifecycle();
  const { user } = auth;

  // AuthBoundary owns navigation policy; this shell only waits for the same
  // authoritative client session and never reads backend cookies on the server.
  if (auth.status === 'initializing' || auth.status === 'authenticating') {
    return <div className="h-screen w-screen animate-pulse bg-[var(--background)]" aria-label="Loading admin" />;
  }
  if (!user || user.role !== 'admin') return null;

  return (
    <div className="h-screen h-[100dvh] w-screen overflow-hidden flex flex-row bg-[var(--background)]">
      <AdminSidebar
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

