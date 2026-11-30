export const FREE_SHARED_STORAGE_BYTES = 512 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unavailable';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) { const kib = bytes / 1024; return `${Number(kib.toFixed(kib < 10 ? 2 : kib < 100 ? 1 : 0))} KiB`; }
  const mib = bytes / (1024 * 1024);
  return `${Number(mib.toFixed(mib < 10 ? 2 : mib < 100 ? 1 : 0))} MiB`;
}

export function tenantStatusLabel(status: string): string { return status.replaceAll('_', ' '); }
