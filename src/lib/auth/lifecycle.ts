import { useSyncExternalStore } from 'react';
import type { ApiSessionUser, AuthMeResponse } from '@/lib/api/types';
import {
  apiFetch,
  apiRequest,
  clearAuthClientState,
  cancelAuthenticatedRequests,
  getAuthGeneration,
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
  startSigningUp,
  startLoggingOut,
  type AuthLifecycleState,
} from './state';
export type { AuthLifecycleStatus } from './state';

const initialState = createInitialAuthState();

let state = initialState;
const listeners = new Set<() => void>();
let authoritativeSessionRequest: { generation: number; promise: Promise<AuthMeResponse> } | null = null;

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

export function beginSignup(): number {
  const generation = clearAuthClientState();
  publish(startSigningUp(generation));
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
  const generation = getAuthGeneration();
  const existingRequest = authoritativeSessionRequest;
  if (existingRequest && existingRequest.generation === generation) return existingRequest.promise;
  const promise = (async () => {
    const first = await apiFetch<AuthMeResponse>('/api/auth/me', { ...options, method: 'GET', cache: 'no-store' });
    if (!first.authenticated && first.code === 'ACCESS_TOKEN_EXPIRED') {
      await apiFetch('/api/auth/refresh', { method: 'POST', cache: 'no-store' });
      return apiFetch<AuthMeResponse>('/api/auth/me', { ...options, method: 'GET', cache: 'no-store' });
    }
    return first;
  })();
  authoritativeSessionRequest = { generation, promise };
  void promise.then(() => {
    if (authoritativeSessionRequest?.promise === promise) authoritativeSessionRequest = null;
  }, () => {
    if (authoritativeSessionRequest?.promise === promise) authoritativeSessionRequest = null;
  });
  return promise;
}

function authDiagnosticsEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_AUTH_NAV_DIAGNOSTICS === '1';
}

export function recordAuthNavigation(component: string, destination: string, reason: string, user?: ApiSessionUser | null): void {
  if (!authDiagnosticsEnabled() || typeof window === 'undefined') return;
  const correlationId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `auth-${Date.now()}`;
  console.debug('[auth-navigation]', {
    component,
    currentRoute: window.location.pathname,
    destination,
    authState: state.status,
    authGeneration: state.generation,
    userId: user?.userId ? `${user.userId.slice(0, 8)}…` : null,
    reason,
    requestCorrelationId: correlationId,
    timestamp: new Date().toISOString(),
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
