import { redirect } from 'next/navigation';
import { apiServerFetch } from './server';
import type { ApiSessionUser, AuthMeResponse, UserRole } from './types';

export async function getApiSession(): Promise<ApiSessionUser | null> {
  try {
    const result = await apiServerFetch<AuthMeResponse>('/api/auth/me');
    return result.authenticated ? result.user || null : null;
  } catch {
    return null;
  }
}

export async function requireApiSession(allowedRoles?: UserRole[], enforceCustomerVerification = true): Promise<ApiSessionUser> {
  const user = await getApiSession();
  if (!user) redirect('/login');
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect(user.role === 'customer' ? '/dashboard' : '/support-console');
  }
  if (!user.emailVerified) redirect('/verify-email');
  if (enforceCustomerVerification && user.role === 'customer' && !user.accountVerified) redirect('/verify-account');
  return user;
}
