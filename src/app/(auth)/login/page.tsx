'use client';

import { apiFetch, apiErrorMessage, apiErrorReference } from '@/lib/api/client';
import { beginAuthentication, fetchAuthoritativeSession, isCurrentAuthGeneration, markAuthenticated, markAuthenticationFailure } from '@/lib/auth/lifecycle';
import type { ApiSessionUser } from '@/lib/api/types';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Loader2, AlertCircle } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const generation = beginAuthentication();

    try {
      const loginResult = await apiFetch<{ authenticated?: boolean; user?: ApiSessionUser }>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      // Prefer an authoritative user returned by login when the Nest
      // contract provides one. Older deployments return only success, so the
      // fallback /me call remains required for those deployments.
      const session = loginResult.user
        ? { authenticated: loginResult.authenticated !== false, user: loginResult.user }
        : await fetchAuthoritativeSession();
      if (!isCurrentAuthGeneration(generation)) return;
      if (!session.authenticated || !session.user) {
        throw new Error('The backend did not return an authenticated session.');
      }
      markAuthenticated(session.user);

      // A full navigation discards the previous App Router tree and its
      // router cache. The dashboard then hydrates from the authoritative
      // backend session, rather than from account A's client tree.
      if (typeof window !== 'undefined') window.location.replace('/');
    } catch (error) {
      // A response from a superseded attempt must not overwrite the current
      // attempt's state or error message.
      if (!isCurrentAuthGeneration(generation)) return;
      markAuthenticationFailure(generation, error);
      setError(`${apiErrorMessage(error, 'Sign in failed. Please try again.')}${apiErrorReference(error)}`);
    } finally {
      if (isCurrentAuthGeneration(generation)) setLoading(false);
    }
  }

  return (
    <div className="card border-[var(--border)] shadow-xl bg-[var(--surface)] p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">Sign In</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Access your managed databases and developer support
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="alert-banner alert-banner-error text-xs" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="email" className="label flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            Email Address
          </label>
          <div className="relative">
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field pl-3 pr-3"
              placeholder="developer@company.com"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="password" className="label flex items-center gap-1.5 mb-0">
              <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field pr-9"
              placeholder="••••••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-0.5"
              tabIndex={-1}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full mt-2 py-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Authenticating...</span>
            </>
          ) : (
            <>
              <span>Sign In to Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-[var(--border)] text-center">
        <p className="text-xs text-[var(--text-secondary)]">
          Don&apos;t have an account?{' '}
          <Link
            href="/signup"
            className="text-[var(--accent)] hover:underline font-medium ml-1"
          >
            Create account
          </Link>
        </p>
      </div>
    </div>
  );
}

