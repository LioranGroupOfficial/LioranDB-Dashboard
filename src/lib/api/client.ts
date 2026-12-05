export type ApiErrorBody = {
  error?: string;
  code?: string;
  message?: string;
  redirectTo?: string;
  requestId?: string;
  [key: string]: unknown;
};

export type ApiErrorKind =
  | 'invalid-credentials'
  | 'account-deactivated'
  | 'session-expired'
  | 'csrf-failed'
  | 'database-auth-failure'
  | 'backend-unavailable'
  | 'request-failed';

function isSafeDisplayMessage(value: unknown): value is string {
  return typeof value === 'string'
    && value.trim().length > 0
    && value.length <= 240
    && !/\r|\n|\b(?:at|stack|traceback)\b|(?:node_modules|src[\\/]|\.tsx?\b|\.js\b)/i.test(value);
}

function classifyApiError(status: number, body: ApiErrorBody): ApiErrorKind {
  const code = typeof body.code === 'string' ? body.code.toUpperCase() : '';
  const serverText = [body.code, body.error, body.message]
    .filter((item): item is string => typeof item === 'string')
    .join(' ')
    .toLowerCase();

  if (code === 'INVALID_CREDENTIALS' || code === 'INVALID_PASSWORD' || code === 'INVALID_EMAIL_PASSWORD') {
    return 'invalid-credentials';
  }
  if (code === 'ACCOUNT_DEACTIVATED' || /deactivat(?:ed|ion)/i.test(serverText)) {
    return 'account-deactivated';
  }
  if (code === 'LDB_AUTH_REQUIRED' || code === 'DATABASE_AUTHENTICATION_FAILED' || code === 'DB_AUTH_FAILURE') {
    return 'database-auth-failure';
  }
  if (isCsrfFailure(body)) return 'csrf-failed';
  if (code === 'ACCESS_TOKEN_EXPIRED') return 'session-expired';
  if (code === 'SESSION_REVOKED' || code === 'REFRESH_TOKEN_EXPIRED' || code === 'REFRESH_TOKEN_INVALID' || code === 'REFRESH_TOKEN_REUSED') return 'session-expired';
  if (status === 401) return 'session-expired';
  if (status >= 500 || status === 408 || status === 429) return 'backend-unavailable';
  return 'request-failed';
}

function safeMessageForApiError(status: number, body: ApiErrorBody, kind: ApiErrorKind): string {
  switch (kind) {
    case 'invalid-credentials':
      return 'Invalid email or password.';
    case 'account-deactivated':
      return 'This account has been deactivated. Please contact support.';
    case 'session-expired':
      return 'Your session has expired. Please sign in again.';
    case 'csrf-failed':
      return 'Secure request setup failed. Please refresh the page and try again.';
    case 'database-auth-failure':
      return 'The authentication service could not verify your session because its database is unavailable. Please try again shortly.';
    case 'backend-unavailable':
      return 'The authentication service is temporarily unavailable. Please try again shortly.';
    default:
      return isSafeDisplayMessage(body.error)
        ? body.error
        : isSafeDisplayMessage(body.message)
        ? body.message
        : `Request failed with status ${status}.`;
  }
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly redirectTo?: string;
  readonly requestId?: string;
  readonly details: ApiErrorBody;
  readonly kind: ApiErrorKind;

  constructor(status: number, body: ApiErrorBody = {}, requestId?: string) {
    const kind = classifyApiError(status, body);
    super(safeMessageForApiError(status, body, kind));
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.redirectTo = body.redirectTo;
    this.requestId = body.requestId || requestId;
    this.details = body;
    this.kind = kind;
  }
}

export type ApiNetworkFailureCategory = 'network' | 'cors' | 'timeout';

export class ApiNetworkError extends Error {
  readonly category: ApiNetworkFailureCategory;
  readonly kind = 'backend-unavailable' as const;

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

/** A caller- or lifecycle-cancelled request is not an authentication failure. */
export class ApiRequestAbortedError extends Error {
  readonly kind = 'request-aborted' as const;

  constructor() {
    super('The request was cancelled.');
    this.name = 'ApiRequestAbortedError';
  }
}

export class ApiConfigurationError extends Error {
  readonly code = 'CSRF_TOKEN_UNAVAILABLE';
  readonly kind = 'csrf-failed' as const;

  constructor() {
    super('Secure request setup is unavailable. Please refresh the page and try again.');
    this.name = 'ApiConfigurationError';
  }
}

export class StaleAuthRequestError extends Error {
  readonly kind = 'stale-auth-request' as const;
  constructor() {
    super('The authentication session changed while the request was in flight.');
    this.name = 'StaleAuthRequestError';
  }
}

export type ApiFetchOptions = Omit<RequestInit, 'body'> & {
  body?: BodyInit | object | null;
};

const defaultApiUrl = process.env.NODE_ENV === 'production' ? 'https://api.liorandb.com' : 'http://localhost:5000';

function isLoopbackOrigin(origin: string): boolean {
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

export function resolveApiOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim() || defaultApiUrl;
  // .env.local is intentionally loaded by Next during builds and can contain
  // a developer API URL. Never allow that value into a production browser
  // bundle or production CSP; production must use the HTTPS API origin.
  if (process.env.NODE_ENV === 'production' && isLoopbackOrigin(configured)) return defaultApiUrl;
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
let refreshInFlight: Promise<void> | null = null;
const REFRESH_LOCK_KEY = 'liorandb_auth_refresh_lock';
let refreshChannel: BroadcastChannel | null = null;

function getRefreshChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!refreshChannel) refreshChannel = new BroadcastChannel('liorandb-auth');
  return refreshChannel;
}

async function waitForOtherTabRefresh(): Promise<void> {
  const channel = getRefreshChannel();
  if (!channel) { await new Promise((resolve) => setTimeout(resolve, 250)); return; }
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => { if (settled) return; settled = true; channel.removeEventListener('message', onMessage); resolve(); };
    const onMessage = (event: MessageEvent) => { if (event.data?.type === 'auth:refresh:done' || event.data?.type === 'auth:refresh:failed') finish(); };
    channel.addEventListener('message', onMessage);
    setTimeout(finish, 5000);
  });
}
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

/** Clear only in-memory request/auth-generation state. The CSRF token is
 * deliberately retained across login/logout transitions because it is not an
 * authenticated identity and rotating it here creates a bootstrap race. */
export function clearAuthClientState(options: { advanceGeneration?: boolean } = {}): number {
  if (options.advanceGeneration === false) {
    csrfBootstrap = null;
    csrfTokenCache = undefined;
    csrfTokenInvalidated = false;
    return authGeneration;
  }
  return cancelAuthenticatedRequests();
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
    let bootstrapPromise: Promise<string | undefined>;
    bootstrapPromise = (async () => {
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

      const responseToken = csrfTokenFromJson(responseBody) || response.headers.get('X-CSRF-Token') || undefined;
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
        if (csrfBootstrap === bootstrapPromise) csrfBootstrap = null;
      });
    csrfBootstrap = bootstrapPromise;
  }

  const token = await csrfBootstrap;
  if (!token) throw new ApiConfigurationError();
  return token;
}

/** Bootstrap CSRF for an unauthenticated login page without changing auth state. */
export async function initializeCsrfProtection(): Promise<void> {
  await ensureCsrfToken();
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
  const authRetry = Boolean((options as ApiFetchOptions & { __authRetry?: boolean }).__authRetry);

  if (isJsonBody(body)) headers.set('Content-Type', 'application/json');
  if (method !== 'GET' && method !== 'HEAD' && !headers.has('X-CSRF-Token')) {
    try {
      headers.set('X-CSRF-Token', await ensureCsrfToken());
    } catch (error) {
      if (requestGeneration !== authGeneration) throw new StaleAuthRequestError();
      throw error;
    }
  }

  let response: Response;
  try {
    response = await requestWithTimeout(apiUrl(path), {
      ...options,
      method,
      headers,
      credentials: 'include',
      body: isJsonBody(body) ? JSON.stringify(body) : (body as BodyInit | null | undefined),
    });
  } catch (error) {
    if (requestGeneration !== authGeneration) throw new StaleAuthRequestError();
    throw error;
  }

  if (requestGeneration !== authGeneration) throw new StaleAuthRequestError();

  const responseBody = (response.status === 401 || response.status === 403)
    ? await response.clone().json().catch(() => undefined)
    : undefined;
  const code = responseBody && typeof responseBody === 'object' && typeof (responseBody as { code?: unknown }).code === 'string'
    ? String((responseBody as { code: string }).code).toUpperCase() : '';
  const refreshable = code === 'ACCESS_TOKEN_EXPIRED';
  const methodIsReplaySafe = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
  const excludedAuthPath = /\/api\/auth\/(login|signup|logout|refresh)$/i.test(path);
  if (refreshable && methodIsReplaySafe && !excludedAuthPath && !authRetry) {
    await refreshAccessToken(requestGeneration);
    if (requestGeneration !== authGeneration) throw new StaleAuthRequestError();
    return apiRequest(path, { ...options, headers, __authRetry: true } as ApiFetchOptions & { __authRetry?: boolean });
  }

  if (response.status === 401 || response.status === 403) {
    if (isCsrfFailure(responseBody)) {
      csrfTokenCache = undefined;
      csrfTokenInvalidated = true;
    }
  }

  return response;
}

async function refreshAccessToken(requestGeneration: number): Promise<void> {
  if (requestGeneration !== authGeneration) throw new StaleAuthRequestError();
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const owner = typeof window !== 'undefined' && typeof localStorage !== 'undefined' ? `tab-${Math.random().toString(36).slice(2)}` : null;
    if (owner && typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem(REFRESH_LOCK_KEY);
      const existingAt = existing ? Number(existing.split(':')[1]) : 0;
      if (existing && Number.isFinite(existingAt) && Date.now() - existingAt < 5000) {
        await waitForOtherTabRefresh();
        return;
      }
      localStorage.setItem(REFRESH_LOCK_KEY, `${owner}:${Date.now()}`);
    }
    const channel = getRefreshChannel();
    channel?.postMessage({ type: 'auth:refresh:start' });
    const csrf = await ensureCsrfToken();
    try {
      const response = await requestWithTimeout(apiUrl('/api/auth/refresh'), {
        method: 'POST', credentials: 'include', cache: 'no-store',
        headers: { Accept: 'application/json', 'X-CSRF-Token': csrf },
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new ApiError(response.status, body, response.headers.get('X-Request-Id') || undefined);
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('auth:refreshed', { detail: body.user }));
      channel?.postMessage({ type: 'auth:refresh:done' });
    } catch (error) {
      channel?.postMessage({ type: 'auth:refresh:failed' });
      throw error;
    } finally {
      if (owner && typeof localStorage !== 'undefined' && localStorage.getItem(REFRESH_LOCK_KEY)?.startsWith(`${owner}:`)) localStorage.removeItem(REFRESH_LOCK_KEY);
    }
  })().finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}

async function requestWithTimeout(input: RequestInfo | URL, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  activeRequestControllers.add(controller);
  let timedOut = false;
  let callerAborted = Boolean(init.signal?.aborted);
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 15000);
  const callerSignal = init.signal;
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', () => {
      callerAborted = true;
      controller.abort();
    }, { once: true });
  }

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof ApiConfigurationError || error instanceof ApiNetworkError) throw error;
    if (callerAborted) throw new ApiRequestAbortedError();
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
  if (error instanceof ApiError || error instanceof ApiNetworkError || error instanceof ApiConfigurationError) {
    return error.message || fallback;
  }
  return fallback;
}

export function apiErrorReference(error: unknown): string {
  const requestId = error instanceof ApiError ? error.requestId : undefined;
  return requestId && /^[A-Za-z0-9._:-]{1,128}$/.test(requestId) ? ` Reference: ${requestId}` : '';
}
