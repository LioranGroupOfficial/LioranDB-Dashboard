'use client';

import { apiFetch, apiErrorMessage, apiErrorReference, isApiError } from '@/lib/api/client';
import { logoutAndNavigate } from '@/lib/auth/lifecycle';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MailCheck, RefreshCw, ArrowRight, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function VerifyEmailPage() {
  const router = useRouter();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  function handleInput(index: number, value: string) {
    if (!/^\d*$/.test(value)) return;
    const next = [...otp];
    next[index] = value.slice(-1);
    setOtp(next);
    if (value && index < 5) {
      inputs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent) {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      inputs.current[5]?.focus();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = otp.join('');
    if (code.length !== 6) {
      setError('Please enter the complete 6-digit code.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await apiFetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: code }),
      });

      router.push('/verify-account');
      router.refresh();
    } catch (error) {
      setError(`${apiErrorMessage(error, 'Verification failed. Please try again.')}${apiErrorReference(error)}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setResendLoading(true);
    setError('');
    setSuccess('');

    try {
      await apiFetch('/api/auth/resend-otp', { method: 'POST' });

      setSuccess('A new verification code has been sent to your email.');
      setResendCooldown(60);
      setOtp(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } catch (error) {
      if (isApiError(error) && typeof error.details.cooldownSeconds === 'number') {
        setResendCooldown(error.details.cooldownSeconds);
      }
      setError(`${apiErrorMessage(error, 'Failed to resend code. Please try again.')}${apiErrorReference(error)}`);
    } finally {
      setResendLoading(false);
    }
  }

  async function handleSignOut() {
    setLogoutLoading(true);
    setError('');
    try {
      await logoutAndNavigate();
    } catch (error) {
      setError(`${apiErrorMessage(error, 'Sign out failed. Please try again.')}${apiErrorReference(error)}`);
      setLogoutLoading(false);
    }
  }

  return (
    <div className="card border-[var(--border)] shadow-xl bg-[var(--surface)] p-6">
      <div className="mb-6">
        <div className="w-10 h-10 rounded-lg bg-[var(--surface-card)] border border-[var(--border)] text-[var(--primary)] flex items-center justify-center mb-3">
          <MailCheck className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-normal font-serif text-[var(--text-primary)] tracking-tight">Verify Your Email</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          We sent a 6-digit verification code to your email address. Enter it below to activate your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="alert-banner alert-banner-error text-xs" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="alert-banner alert-banner-success text-xs" role="status">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--primary)]" />
            <span>{success}</span>
          </div>
        )}

        <div>
          <label className="label mb-3 block text-center">Enter 6-Digit Code</label>
          <div className="flex gap-2 justify-center" onPaste={handlePaste}>
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => { inputs.current[index] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleInput(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                className="w-11 h-13 text-center text-xl font-mono font-bold rounded-lg border focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-colors"
                style={{
                  background: 'var(--surface-card)',
                  borderColor: digit ? 'var(--primary)' : 'var(--border)',
                  color: 'var(--text-primary)',
                }}
                aria-label={`Digit ${index + 1}`}
              />
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || otp.join('').length !== 6}
          className="btn-primary w-full py-2.5"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <>
              <span>Verify &amp; Continue</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-[var(--border)] text-center">
        <p className="text-xs text-[var(--text-secondary)]">
          Didn&apos;t receive the code?{' '}
          <button
            onClick={handleResend}
            disabled={resendLoading || resendCooldown > 0}
            className="text-[var(--primary)] hover:underline font-medium disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1 ml-1"
          >
            {resendLoading && <RefreshCw className="w-3 h-3 animate-spin" />}
            {resendCooldown > 0
              ? `Resend in ${resendCooldown}s`
              : 'Resend Code'}
          </button>
        </p>
        <p className="mt-2 text-[11px] text-[var(--text-muted)]">
          Code expires in 10 minutes.
        </p>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={logoutLoading}
          className="mt-4 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
        >
          {logoutLoading ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </div>
  );
}
