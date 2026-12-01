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
  const cookie = selectForwardedCookies(incoming.get('cookie'));
  const userAgent = incoming.get('user-agent');
  if (cookie) forwardedHeaders.set('cookie', cookie);
  if (userAgent) forwardedHeaders.set('user-agent', userAgent);
  if ((options.method || 'GET').toUpperCase() !== 'GET' && !forwardedHeaders.has('X-CSRF-Token')) {
    const csrfToken = getCookie(cookie, 'liorandb_csrf');
    if (csrfToken) forwardedHeaders.set('X-CSRF-Token', csrfToken);
  }
  forwardedHeaders.set('cache-control', 'no-store');

  return apiFetch<T>(path, {
    ...options,
    headers: forwardedHeaders,
    cache: 'no-store',
  });
}

function selectForwardedCookies(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  const allowed = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter((part) => /^(liorandb_session|liorandb_csrf)=/.test(part));
  return allowed.length ? allowed.join('; ') : undefined;
}

function getCookie(cookieHeader: string | undefined, name: string): string | undefined {
  return cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}
