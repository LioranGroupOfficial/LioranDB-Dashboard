import type { ApiSessionUser } from '@/lib/api/types';

export type AuthLifecycleStatus =
  | 'initializing'
  | 'unauthenticated'
  | 'authenticating'
  | 'authenticated'
  | 'logging-out'
  | 'backend-unavailable'
  | 'request-failed';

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
    && state.status !== 'backend-unavailable'
    && state.status !== 'request-failed';
}

export function failAuthentication(
  generation: number,
  status: Extract<AuthLifecycleStatus, 'backend-unavailable' | 'request-failed'>,
): AuthLifecycleState {
  return { status, user: null, generation };
}
