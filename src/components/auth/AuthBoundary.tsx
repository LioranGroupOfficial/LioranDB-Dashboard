'use client';

import { useEffect, useMemo, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { fetchAuthoritativeSession, markAuthenticated, markAuthenticationFailure, markUnauthenticated, recordAuthNavigation, useAuthLifecycle } from '@/lib/auth/lifecycle';
import type { ApiSessionUser } from '@/lib/api/types';

const PUBLIC_PATHS = ['/login', '/signup', '/forgot-password', '/reset-password'];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function destinationFor(user: ApiSessionUser): string {
  if (!user.emailVerified) return '/verify-email';
  if (user.role === 'admin') return '/admin';
  if (user.role === 'support') return '/support-console';
  return user.accountVerified ? '/dashboard' : '/verify-account';
}

function isAllowedPath(pathname: string, user: ApiSessionUser): boolean {
  if (pathname === '/') return false;
  if (pathname === '/verify-email') return !user.emailVerified;
  if (pathname === '/verify-account') return user.emailVerified && user.role === 'customer' && !user.accountVerified;
  if (!user.emailVerified || (user.role === 'customer' && !user.accountVerified)) return false;
  if (pathname === '/support-console' || pathname.startsWith('/support-console/')) return user.role === 'admin' || user.role === 'support';
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return user.role === 'admin';
  if (pathname === '/dashboard' || pathname.startsWith('/database') || pathname.startsWith('/billing') || pathname.startsWith('/usage') || pathname.startsWith('/account') || pathname.startsWith('/support') || pathname.startsWith('/onboarding')) return user.role === 'customer';
  return true;
}

function LoadingShell() {
  return <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-6"><div className="h-24 w-full max-w-md animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface-card)]" aria-label="Loading" /></main>;
}

export default function AuthBoundary({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useAuthLifecycle();
  const publicPath = useMemo(() => isPublicPath(pathname), [pathname]);
  const navigationKey = useRef<string | null>(null);

  useEffect(() => {
    const onRefresh = (event: Event) => {
      const user = (event as CustomEvent<ApiSessionUser | undefined>).detail;
      if (user) markAuthenticated(user, auth.generation);
    };
    window.addEventListener('auth:refreshed', onRefresh);
    return () => window.removeEventListener('auth:refreshed', onRefresh);
  }, [auth.generation]);

  useEffect(() => {
    if (publicPath || auth.status !== 'initializing') return;
    const generation = auth.generation;
    void fetchAuthoritativeSession({ credentials: 'include' })
      .then((session) => {
        if (!session.authenticated || !session.user) markUnauthenticated(generation);
        else markAuthenticated(session.user, generation);
      })
      .catch((error) => markAuthenticationFailure(generation, error));
  }, [auth.generation, auth.status, publicPath]);

  useEffect(() => {
    if (publicPath) return;
    if (auth.status === 'unauthenticated') {
      const key = `${auth.generation}:${pathname}:/login`;
      if (navigationKey.current !== key) {
        navigationKey.current = key;
        recordAuthNavigation('AuthBoundary', '/login', 'authoritative session check confirmed unauthenticated', auth.user);
        router.replace('/login');
      }
      return;
    }
    if (auth.status !== 'authenticated' || !auth.user) return;
    if (!isAllowedPath(pathname, auth.user)) {
      const destination = destinationFor(auth.user);
      const key = `${auth.generation}:${pathname}:${destination}`;
      if (navigationKey.current !== key) {
        navigationKey.current = key;
        recordAuthNavigation('AuthBoundary', destination, 'authenticated user is not allowed on current route', auth.user);
        router.replace(destination);
      }
    }
  }, [auth.generation, auth.status, auth.user, pathname, publicPath, router]);

  if (publicPath) return <>{children}</>;
  if (auth.status === 'initializing' || auth.status === 'authenticating' || auth.status === 'signing-up' || auth.status === 'logging-out') return <LoadingShell />;
  if (auth.status === 'unavailable') {
    return <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-6"><section className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-6 text-center"><h1 className="text-lg font-semibold">Authentication service unavailable</h1><p className="mt-2 text-sm text-[var(--text-secondary)]">We could not verify your session. Your account has not been signed out.</p><button className="btn-primary mt-4 px-4 py-2" onClick={() => window.location.reload()}>Try again</button></section></main>;
  }
  if (auth.status === 'unauthenticated' || !auth.user || !isAllowedPath(pathname, auth.user)) return <LoadingShell />;
  return <>{children}</>;
}
