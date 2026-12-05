import { redirect } from 'next/navigation';
import { ApiSessionUnavailableError, getApiSession } from '@/lib/api/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let user;

  try {
    user = await getApiSession();
  } catch (error) {
    if (!(error instanceof ApiSessionUnavailableError)) throw error;

    return (
      <main className="flex min-h-[60vh] items-center justify-center px-4 py-12">
        <section
          aria-labelledby="auth-service-unavailable-heading"
          className="w-full max-w-md space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-6 text-center shadow-2xs"
        >
          <h1 id="auth-service-unavailable-heading" className="text-xl font-semibold text-[var(--text-primary)]">
            Temporarily unavailable
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            We could not reach the authentication service. Please try again in a moment.
          </p>
          {error.requestId && <p className="text-xs text-[var(--text-muted)]">Reference: {error.requestId}</p>}
          <a
            href="/"
            className="btn-secondary inline-flex items-center justify-center px-4 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Try again
          </a>
        </section>
      </main>
    );
  }

  if (!user) {
    redirect('/login');
  }

  if (!user.emailVerified) {
    redirect('/verify-email');
  }

  if (user.role === 'admin') {
    redirect('/admin');
  }

  if (user.role === 'support') {
    redirect('/support-console');
  }

  redirect('/dashboard');
}

