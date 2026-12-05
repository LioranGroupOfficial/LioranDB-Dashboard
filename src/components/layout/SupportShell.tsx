'use client';

import { useState } from 'react';
import SupportSidebar from '@/components/layout/SupportSidebar';
import AdminHeader from '@/components/layout/AdminHeader';
import { useAuthLifecycle } from '@/lib/auth/lifecycle';
import FullScreenLoader from '@/components/auth/FullScreenLoader';

interface Props {
  children: React.ReactNode;
}

export default function SupportShell({ children }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const auth = useAuthLifecycle();
  const { user } = auth;
  if (auth.status === 'initializing' || auth.status === 'authenticating') return <FullScreenLoader />;
  if (!user) return null;

  return (
    <div className="h-screen h-[100dvh] w-screen overflow-hidden flex flex-row bg-[var(--background)]">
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

