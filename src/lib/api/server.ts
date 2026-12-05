import { apiFetch, type ApiFetchOptions } from './client';

/**
 * Kept only for non-personalized server rendering. Authentication is a
 * browser concern because Nest owns host-only session cookies on the API
 * origin. Protected data must use the browser API client instead.
 */
export async function apiServerFetch<T = unknown>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  return apiFetch<T>(path, {
    ...options,
    cache: 'no-store',
  });
}
