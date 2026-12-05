import type { ApiSessionUser } from '@/lib/api/types';

/** @deprecated Route authorization is enforced by AuthBoundary for presentation and NestJS for every API request. */
export function isAccountVerified(user: Partial<ApiSessionUser> | { role?: string; accountVerified?: boolean } | null | undefined): boolean {
  const candidate = user as Partial<ApiSessionUser> & { accountRegistrationPaid?: boolean; accountVerification?: { feePaid?: boolean } } | null | undefined;
  return Boolean(candidate && (candidate.role === 'admin' || candidate.role === 'support' || candidate.accountVerified === true || candidate.accountRegistrationPaid === true || candidate.accountVerification?.feePaid === true));
}
