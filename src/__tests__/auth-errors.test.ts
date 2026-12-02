import {
  ApiConfigurationError,
  ApiError,
  ApiNetworkError,
  apiErrorMessage,
} from '@/lib/api/client';

describe('safe authentication error classification', () => {
  it('does not expose a database or server stack trace for HTTP 500', () => {
    const error = new ApiError(
      500,
      {
        code: 'LDB_AUTH_REQUIRED',
        error: 'Database FindOne operation rejected\n at AuthService.findUser (auth.service.ts:42:9)',
      },
      'req-auth-500',
    );

    expect(error.kind).toBe('database-auth-failure');
    expect(error.requestId).toBe('req-auth-500');
    expect(apiErrorMessage(error, 'fallback')).toBe('The authentication service could not verify your session because its database is unavailable. Please try again shortly.');
    expect(apiErrorMessage(error, 'fallback')).not.toContain('FindOne');
    expect(new ApiError(500, { error: 'Internal server error' }).kind).toBe('backend-unavailable');
  });

  it('distinguishes invalid credentials from infrastructure failures', () => {
    const error = new ApiError(401, { code: 'INVALID_CREDENTIALS', error: 'Invalid email or password.' });
    expect(error.kind).toBe('invalid-credentials');
    expect(error.message).toBe('Invalid email or password.');
  });

  it('distinguishes deactivated accounts, expired sessions, and CSRF failures', () => {
    expect(new ApiError(403, { code: 'ACCOUNT_DEACTIVATED' }).kind).toBe('account-deactivated');
    expect(new ApiError(401, { code: 'AUTH_REQUIRED' }).kind).toBe('session-expired');
    expect(new ApiError(403, { code: 'CSRF_TOKEN_INVALID' }).kind).toBe('csrf-failed');
  });

  it('keeps setup and network failures actionable without server details', () => {
    expect(new ApiConfigurationError().message).toContain('Secure request setup');
    expect(new ApiNetworkError('timeout').message).toContain('timed out');
  });
});
