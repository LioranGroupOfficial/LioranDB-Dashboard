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

  constructor(status: number, body: ApiErrorBody = {}) {
    super(body.error || body.message || `Request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.redirectTo = body.redirectTo;
    this.requestId = body.requestId;
    this.details = body;
  }
}

export type ApiFetchOptions = Omit<RequestInit, 'body'> & {
  body?: BodyInit | object | null;
};

const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') || '';

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${configuredApiUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

function csrfToken(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.match(/(?:^|;\s*)liorandb_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : undefined;
}

let csrfBootstrap: Promise<void> | null = null;

async function ensureCsrfToken(): Promise<string | undefined> {
  const existing = csrfToken();
  if (existing) return existing;
  if (typeof window === 'undefined') return undefined;

  if (!csrfBootstrap) {
    csrfBootstrap = fetch(apiUrl('/api/auth/me'), {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
        csrfBootstrap = null;
      });
  }

  await csrfBootstrap;
  return csrfToken();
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
    throw new ApiError(response.status, payload as ApiErrorBody);
  }

  return payload as T;
}

/** Fetch-compatible escape hatch for existing interactive components. */
export async function apiRequest(path: string, options: ApiFetchOptions = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body;

  if (isJsonBody(body)) {
    headers.set('Content-Type', 'application/json');
  }
  if (method !== 'GET' && method !== 'HEAD') {
    const token = await ensureCsrfToken();
    if (token && !headers.has('X-CSRF-Token')) headers.set('X-CSRF-Token', token);
  }

  return fetch(apiUrl(path), {
    ...options,
    method,
    headers,
    credentials: 'include',
    body: isJsonBody(body) ? JSON.stringify(body) : (body as BodyInit | null | undefined),
  });
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof Error ? error.message || fallback : fallback;
}
