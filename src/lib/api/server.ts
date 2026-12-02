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
  forwardedHeaders.set('pragma', 'no-cache');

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
  if (!allowed.length) return undefined;

  // A browser can temporarily send both a host-only and an old domain cookie
  // with the same name during migration. Forward one deterministic value so
  // the backend never receives an ambiguous session identity. Cookie order is
  // browser-defined; the backend must still expire any legacy duplicate.
  const firstByName = new Map<string, string>();
  for (const entry of allowed) {
    const name = entry.slice(0, entry.indexOf('='));
    if (!firstByName.has(name)) firstByName.set(name, entry);
  }
  return Array.from(firstByName.values()).join('; ');
}

function getCookie(cookieHeader: string | undefined, name: string): string | undefined {
  return cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}
