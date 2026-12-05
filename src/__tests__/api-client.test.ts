import { apiRequest, apiUrl, ApiRequestAbortedError } from '@/lib/api/client';

describe('NestJS API client boundary', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('resolves auth paths against the configured API origin without duplicate prefixes', () => {
    const resolved = new URL(apiUrl('/api/auth/login'));

    expect(resolved.pathname).toBe('/api/auth/login');
    expect(resolved.pathname).not.toContain('/api/api/');
    expect(resolved.origin).toBe(
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://localhost:5000',
    );
  });

  it('uses credentials and the backend CSRF response for state-changing requests', async () => {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
    const calls: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      calls.push({ input, init });
      if (calls.length === 1) {
        return new Response(JSON.stringify({ authenticated: false, csrfToken: 'csrf-in-memory' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('{}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    await apiRequest('/api/auth/login', { method: 'POST', body: { email: 'a@example.com', password: 'secret' } });

    expect(String(calls[1].input)).toBe(apiUrl('/api/auth/login'));
    expect(calls[1].init?.credentials).toBe('include');
    expect(new Headers(calls[1].init?.headers).get('X-CSRF-Token')).toBe('csrf-in-memory');
    delete (globalThis as { window?: unknown }).window;
  });

  it('keeps caller cancellation distinct from a backend outage', async () => {
    const controller = new AbortController();
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      await new Promise<void>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      });
      throw new Error('unreachable');
    });

    const request = apiRequest('/api/billing/estimate', { signal: controller.signal });
    controller.abort();

    await expect(request).rejects.toBeInstanceOf(ApiRequestAbortedError);
  });
});
