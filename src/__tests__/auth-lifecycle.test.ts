import {
  acceptAuthenticatedSession,
  canCommitAuthResponse,
  completeLogout,
  createInitialAuthState,
  restoreAfterLogoutFailure,
  startAuthenticating,
  startLoggingOut,
} from '@/lib/auth/state';

const customerA = {
  userId: 'customer-a',
  email: 'a@example.com',
  role: 'customer' as const,
  emailVerified: true,
  accountVerified: true,
};

const customerB = { ...customerA, userId: 'customer-b', email: 'b@example.com' };

describe('authentication account isolation state machine', () => {
  it('does not retain account A when account B authenticates', () => {
    const accountA = acceptAuthenticatedSession(1, customerA);
    const switching = startAuthenticating(2);
    const accountB = acceptAuthenticatedSession(2, customerB);

    expect(accountA.user?.userId).toBe('customer-a');
    expect(switching.user).toBeNull();
    expect(accountB.user?.userId).toBe('customer-b');
  });

  it('rejects a late response from the previous generation', () => {
    const switching = startAuthenticating(2);
    expect(canCommitAuthResponse(switching, 1)).toBe(false);
    expect(canCommitAuthResponse(switching, 2)).toBe(true);
  });

  it('clears protected identity after an authoritative logout', () => {
    const loggedOut = completeLogout(3);
    expect(loggedOut.status).toBe('unauthenticated');
    expect(loggedOut.user).toBeNull();
  });

  it('restores the current identity when logout fails', () => {
    const restored = restoreAfterLogoutFailure(4, customerA);
    expect(restored.status).toBe('authenticated');
    expect(restored.user?.userId).toBe('customer-a');
  });

  it('models initialization, logout transition, and empty initial identity', () => {
    const initial = createInitialAuthState();
    const loggingOut = startLoggingOut(5);
    expect(initial.status).toBe('initializing');
    expect(initial.user).toBeNull();
    expect(loggingOut.status).toBe('logging-out');
    expect(loggingOut.user).toBeNull();
  });
});
