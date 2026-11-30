import { headers } from 'next/headers';
import { apiFetch, type ApiFetchOptions } from './client';

/**
 * Server Components use the same backend contract as the browser, but must
 * explicitly forward the incoming session cookie. User-specific responses are
 * never cached in Next's data cache.
 */
export async function apiServerFetch<T = unknown>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const incoming = await headers();
  const forwardedHeaders = new Headers(options.headers);
  const cookie = incoming.get('cookie');
  const userAgent = incoming.get('user-agent');
  if (cookie) forwardedHeaders.set('cookie', cookie);
  if (userAgent) forwardedHeaders.set('user-agent', userAgent);
  forwardedHeaders.set('cache-control', 'no-store');

  return apiFetch<T>(path, {
    ...options,
    headers: forwardedHeaders,
    cache: 'no-store',
  });
}
