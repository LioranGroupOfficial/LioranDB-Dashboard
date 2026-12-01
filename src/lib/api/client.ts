export type ApiErrorBody = {
  error?: string;
  code?: string;
  message?: string;
  redirectTo?: string;
  requestId?: string;
  [key: string]: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly redirectTo?: string;
  readonly requestId?: string;
  readonly details: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody = {}, requestId?: string) {
    super(body.error || body.message || `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.redirectTo = body.redirectTo;
    this.requestId = body.requestId || requestId;
    this.details = body;
  }
}

export type ApiNetworkFailureCategory = 'network' | 'cors' | 'timeout';

export class ApiNetworkError extends Error {
  readonly category: ApiNetworkFailureCategory;

  constructor(category: ApiNetworkFailureCategory) {
    super(
      category === 'timeout'
        ? 'The API request timed out. Please try again.'
        : 'Unable to reach the API service. Please check your connection and try again.',
    );
    this.name = 'ApiNetworkError';
    this.category = category;
  }
}

export class ApiConfigurationError extends Error {
  readonly code = 'CSRF_TOKEN_UNAVAILABLE';

  constructor() {
    super('Secure request setup is unavailable. Please refresh the page and try again.');
    this.name = 'ApiConfigurationError';
  }
}

export class StaleAuthRequestError extends Error {
  constructor() {
    super('The authentication session changed while the request was in flight.');
    this.name = 'StaleAuthRequestError';
  }
}

export type ApiFetchOptions = Omit<RequestInit, 'body'> & {
  body?: BodyInit | object | null;
};

const defaultApiUrl = process.env.NODE_ENV === 'production' ? 'https://api.liorandb.com' : 'http://localhost:5000';

function resolveApiOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim() || defaultApiUrl;
  try {
    // Use only the origin so https://api.liorandb.com/api cannot create
    // accidental /api/api/... requests.
    return new URL(configured).origin;
  } catch {
    return new URL(defaultApiUrl).origin;
  }
}

const configuredApiUrl = resolveApiOrigin();

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${configuredApiUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

let csrfTokenCache: string | undefined;
let csrfTokenInvalidated = false;
let csrfBootstrap: Promise<string | undefined> | null = null;
let authGeneration = 0;
const activeRequestControllers = new Set<AbortController>();

/**
 * Abort personalized browser requests before an account transition. The
 * backend session remains authoritative; this only prevents late responses
 * from the previous account from updating the current UI.
 */
export function cancelAuthenticatedRequests(): number {
  authGeneration += 1;
  activeRequestControllers.forEach((controller) => controller.abort());
  activeRequestControllers.clear();
  // A bootstrap promise may refer to the old session generation. Let the
  // next request create a fresh bootstrap rather than awaiting that promise.
  csrfBootstrap = null;
  return authGeneration;
}

/** Clear only in-memory authentication client state. Browser cookies remain
 * under backend control and are never read or written here. */
export function clearAuthClientState(): number {
  const generation = cancelAuthenticatedRequests();
  csrfTokenCache = undefined;
  csrfTokenInvalidated = true;
  csrfBootstrap = null;
  return generation;
}

export function getAuthGeneration(): number {
  return authGeneration;
}

function csrfTokenFromJson(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const value = (body as { csrfToken?: unknown }).csrfToken;
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function isCsrfFailure(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const value = body as { code?: unknown; error?: unknown; message?: unknown };
  return [value.code, value.error, value.message]
    .filter((item): item is string => typeof item === 'string')
    .some((item) => /csrf|cross[- ]site request/i.test(item));
}

async function ensureCsrfToken(): Promise<string> {
  const existing = csrfTokenInvalidated ? undefined : csrfTokenCache;
  if (existing) return existing;
  if (typeof window === 'undefined') throw new ApiConfigurationError();

  if (!csrfBootstrap) {
    const bootstrapGeneration = authGeneration;
    csrfBootstrap = (async () => {
      const response = await requestWithTimeout(apiUrl('/api/auth/me'), {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });

      if (bootstrapGeneration !== authGeneration) throw new StaleAuthRequestError();

      // The backend keeps the CSRF cookie host-only on api.liorandb.com and
      // returns the matching token in the /api/auth/me JSON response.
      const responseBody = await response.json().catch(() => undefined);
      if (!response.ok) {
        throw new ApiError(
          response.status,
          (responseBody && typeof responseBody === 'object' ? responseBody : {}) as ApiErrorBody,
          response.headers.get('X-Request-Id') || undefined,
        );
      }

      const responseToken = csrfTokenFromJson(responseBody);
      if (responseToken) {
        csrfTokenCache = responseToken;
        csrfTokenInvalidated = false;
        return responseToken;
      }

      return undefined;
    })()
      .catch((error) => {
        if (error instanceof ApiNetworkError || error instanceof ApiError || error instanceof StaleAuthRequestError) throw error;
        throw new ApiConfigurationError();
      })
      .finally(() => {
        csrfBootstrap = null;
      });
  }

  const token = await csrfBootstrap;
  if (!token) throw new ApiConfigurationError();
  return token;
}

function isJsonBody(body: unknown): body is object {
  return !!body && typeof body === 'object' && !(body instanceof FormData) && !(body instanceof Blob) && !(body instanceof ArrayBuffer);
}

export async function apiFetch<T = unknown>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const response = await apiRequest(path, options);

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : await response.text().then((text) => (text ? { message: text } : {}));

  if (!response.ok) {
    throw new ApiError(response.status, payload as ApiErrorBody, response.headers.get('X-Request-Id') || undefined);
  }

  return payload as T;
}

/** Fetch-compatible escape hatch for existing interactive components. */
export async function apiRequest(path: string, options: ApiFetchOptions = {}): Promise<Response> {
  const requestGeneration = authGeneration;
  const headers = new Headers(options.headers);
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body;

  if (isJsonBody(body)) headers.set('Content-Type', 'application/json');
  if (method !== 'GET' && method !== 'HEAD' && !headers.has('X-CSRF-Token')) {
    headers.set('X-CSRF-Token', await ensureCsrfToken());
  }

  const response = await requestWithTimeout(apiUrl(path), {
    ...options,
    method,
    headers,
    credentials: 'include',
    body: isJsonBody(body) ? JSON.stringify(body) : (body as BodyInit | null | undefined),
  });

  if (requestGeneration !== authGeneration) throw new StaleAuthRequestError();

  // Do not replay a mutation automatically. Clear the in-memory token so the
  // next user-initiated request obtains a fresh token after expiry/rotation.
  if (response.status === 401 || response.status === 403) {
    const responseBody = await response.clone().json().catch(() => undefined);
    if (isCsrfFailure(responseBody)) {
      csrfTokenCache = undefined;
      csrfTokenInvalidated = true;
    }
  }

  return response;
}

async function requestWithTimeout(input: RequestInfo | URL, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  activeRequestControllers.add(controller);
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 15000);
  const callerSignal = init.signal;
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof ApiConfigurationError || error instanceof ApiNetworkError) throw error;
    throw new ApiNetworkError(timedOut ? 'timeout' : 'network');
  } finally {
    clearTimeout(timeoutId);
    activeRequestControllers.delete(controller);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message || fallback : fallback;
}
