import { redirect } from 'next/navigation';
import { apiServerFetch } from './server';
import { ApiError, ApiNetworkError } from './client';
import type { ApiSessionUser, AuthMeResponse, UserRole } from './types';

export class ApiSessionUnavailableError extends Error {
  readonly requestId?: string;

  constructor(requestId?: string) {
    const reference = requestId && /^[A-Za-z0-9._:-]{1,128}$/.test(requestId) ? ` Reference: ${requestId}` : '';
    super(`The authentication service is temporarily unavailable. Please try again shortly.${reference}`);
    this.name = 'ApiSessionUnavailableError';
    this.requestId = requestId;
  }
}

export async function getApiSession(): Promise<ApiSessionUser | null> {
  try {
    const result = await apiServerFetch<AuthMeResponse>('/api/auth/me');
    if (!result.authenticated) return null;
    if (!result.user) throw new ApiSessionUnavailableError();
    return result.user;
  } catch (error) {
    // Only an explicit unauthenticated response means “logged out”. A 500,
    // timeout, or malformed session response must not redirect an otherwise
    // valid user to the login page or accept stale protected UI.
    if (error instanceof ApiError && error.status === 401) return null;
    if (error instanceof ApiSessionUnavailableError) throw error;
    if (error instanceof ApiError || error instanceof ApiNetworkError) {
      throw new ApiSessionUnavailableError(error instanceof ApiError ? error.requestId : undefined);
    }
    throw new ApiSessionUnavailableError();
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
