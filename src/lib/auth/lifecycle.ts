import { useSyncExternalStore } from 'react';
import type { ApiSessionUser, AuthMeResponse } from '@/lib/api/types';
import {
  apiFetch,
  apiRequest,
  clearAuthClientState,
  cancelAuthenticatedRequests,
  ApiError,
  ApiNetworkError,
  ApiRequestAbortedError,
  type ApiFetchOptions,
} from '@/lib/api/client';
import {
  acceptAuthenticatedSession,
  completeLogout,
  createInitialAuthState,
  failAuthentication,
  restoreAfterLogoutFailure,
  startAuthenticating,
  startLoggingOut,
  type AuthLifecycleState,
} from './state';
export type { AuthLifecycleStatus } from './state';

const initialState = createInitialAuthState();

let state = initialState;
const listeners = new Set<() => void>();

function publish(next: AuthLifecycleState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeAuthLifecycle(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAuthLifecycleSnapshot(): AuthLifecycleState {
  return state;
}

export function useAuthLifecycle(): AuthLifecycleState {
  return useSyncExternalStore(subscribeAuthLifecycle, getAuthLifecycleSnapshot, getAuthLifecycleSnapshot);
}

export function beginAuthentication(): number {
  const generation = clearAuthClientState();
  publish(startAuthenticating(generation));
  return generation;
}

export function markUnauthenticated(generation = state.generation): void {
  if (!isCurrentAuthGeneration(generation)) return;
  publish(completeLogout(state.generation));
}

export function markAuthenticated(user: ApiSessionUser, generation = state.generation): void {
  if (!isCurrentAuthGeneration(generation) || state.status === 'logging-out') return;
  publish(acceptAuthenticatedSession(generation, user));
}

export function markAuthenticationFailure(generation: number, error: unknown): void {
  if (!isCurrentAuthGeneration(generation)) return;
  if (error instanceof ApiRequestAbortedError) return;

  if (error instanceof ApiError && (error.kind === 'invalid-credentials' || error.kind === 'session-expired')) {
    publish(completeLogout(generation));
    return;
  }

  const status = error instanceof ApiNetworkError
    || (error instanceof ApiError && (error.kind === 'backend-unavailable' || error.kind === 'database-auth-failure'))
    ? 'backend-unavailable'
    : 'request-failed';
  publish(failAuthentication(generation, status));
}

export function beginLogout(): number {
  const generation = cancelAuthenticatedRequests();
  publish(startLoggingOut(generation));
  return generation;
}

export function isCurrentAuthGeneration(generation: number): boolean {
  return state.generation === generation;
}

export async function fetchAuthoritativeSession(options: ApiFetchOptions = {}): Promise<AuthMeResponse> {
  return apiFetch<AuthMeResponse>('/api/auth/me', {
    ...options,
    method: 'GET',
    cache: 'no-store',
  });
}

export async function logoutCurrentSession(): Promise<void> {
  const previousUser = state.user;
  const generation = beginLogout();

  try {
    await apiFetch('/api/auth/logout', {
      method: 'POST',
      cache: 'no-store',
    });
    const session = await fetchAuthoritativeSession({ credentials: 'include' });
    if (session.authenticated || session.user) {
      throw new Error('The backend did not confirm that the session was logged out.');
    }
  } catch (error) {
    // A failed logout must not be presented as a successful account switch.
    if (isCurrentAuthGeneration(generation)) {
      publish(restoreAfterLogoutFailure(generation, previousUser));
    }
    throw error;
  }

  if (!isCurrentAuthGeneration(generation)) return;
  clearAuthClientState({ advanceGeneration: false });
  markUnauthenticated(generation);
}

export async function logoutAndNavigate(): Promise<void> {
  await logoutCurrentSession();
  window.location.replace('/login');
}

// Keep this import in the module's public surface so callers do not need to
// reach into the API client for the request cancellation primitive.
export { apiRequest };
