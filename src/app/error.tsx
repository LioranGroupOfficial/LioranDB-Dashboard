'use client';

import { useTransition } from 'react';
import { RefreshCw } from 'lucide-react';

// Do not automatically retry or call the legacy local database reconnect
// endpoint here. Auth failures must remain visible and must not trigger a
// redirect or a retry loop against a different authority.
export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [isPending, startTransition] = useTransition();
  const reference = error?.message.match(/Reference: ([A-Za-z0-9._:-]{1,128})$/)?.[1];

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <section aria-labelledby="service-unavailable-heading" className="w-full max-w-md space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] p-6 text-center shadow-2xs">
        <h1 id="service-unavailable-heading" className="text-xl font-semibold text-[var(--text-primary)]">
          Temporarily unavailable
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          The authentication or data service could not complete this request. Please try again in a moment.
        </p>
        {reference && <p className="text-xs text-[var(--text-muted)]">Reference: {reference}</p>}
        <button
          type="button"
          disabled={isPending}
          onClick={() => startTransition(() => retry())}
          className="btn-secondary inline-flex items-center justify-center gap-2 px-4 py-2 text-sm disabled:cursor-wait disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${isPending ? 'animate-spin' : ''}`} />
          {isPending ? 'Loading again...' : 'Try again'}
        </button>
        <p role="status" className="sr-only">{isPending ? 'Retrying the request.' : ''}</p>
      </section>
    </main>
  );
}
