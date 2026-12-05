'use client';

import { LoaderCircle } from 'lucide-react';

export default function FullScreenLoader() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--background)] px-6" role="status" aria-label="Loading">
      <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-card)]">
        <LoaderCircle className="h-7 w-7 animate-spin text-[var(--text-secondary)]" aria-hidden="true" />
      </div>
      <span className="sr-only">Loading</span>
    </main>
  );
}
