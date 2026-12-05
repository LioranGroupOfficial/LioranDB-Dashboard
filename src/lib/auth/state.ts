import type { ApiSessionUser } from '@/lib/api/types';

export type AuthLifecycleStatus =
  | 'initializing'
  | 'unauthenticated'
  | 'authenticating'
  | 'signing-up'
  | 'authenticated'
  | 'logging-out'
  | 'unavailable';

export interface AuthLifecycleState {
  status: AuthLifecycleStatus;
  user: ApiSessionUser | null;
  generation: number;
}

export function createInitialAuthState(): AuthLifecycleState {
  return { status: 'initializing', user: null, generation: 0 };
}

export function startAuthenticating(generation: number): AuthLifecycleState {
  return { status: 'authenticating', user: null, generation };
}

export function startSigningUp(generation: number): AuthLifecycleState {
  return { status: 'signing-up', user: null, generation };
}

export function acceptAuthenticatedSession(generation: number, user: ApiSessionUser): AuthLifecycleState {
  return { status: 'authenticated', user, generation };
}

export function startLoggingOut(generation: number): AuthLifecycleState {
  return { status: 'logging-out', user: null, generation };
}

export function restoreAfterLogoutFailure(generation: number, user: ApiSessionUser | null): AuthLifecycleState {
  return { status: 'authenticated', user, generation };
}

export function completeLogout(generation: number): AuthLifecycleState {
  return { status: 'unauthenticated', user: null, generation };
}

export function canCommitAuthResponse(state: AuthLifecycleState, generation: number): boolean {
  return state.generation === generation
    && state.status !== 'logging-out'
    && state.status !== 'unavailable';
}

export function failAuthentication(
  generation: number,
  reason: 'backend-unavailable' | 'request-failed',
): AuthLifecycleState {
  void reason;
  return { status: 'unavailable', user: null, generation };
}
