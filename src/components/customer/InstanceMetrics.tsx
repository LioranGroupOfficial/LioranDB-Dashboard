'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api/client';

type MetricValue = number | string | null;
interface Metrics {
  health: MetricValue;
  availability: MetricValue;
  storageBytes: MetricValue;
  memoryBytesUsed: MetricValue;
  databaseCount: MetricValue;
  collectionCount: MetricValue;
  documentCount: MetricValue;
  activeConnections: MetricValue;
  uptimeSeconds: MetricValue;
  engineVersion: MetricValue;
  readThroughput: MetricValue;
  writeThroughput: MetricValue;
  latencyMs: MetricValue;
  measuredAt: string;
  freshness: string;
}

const POLL_MS = 15_000;
const REQUEST_TIMEOUT_MS = 4_000;

function display(value: MetricValue, format?: (value: number) => string): string {
  if (value === null || value === undefined || value === '') return 'Unavailable';
  return typeof value === 'number' && format ? format(value) : String(value);
}

function bytes(value: number): string {
  if (value < 1024) return `${value} B`;
  const units = ['KiB', 'MiB', 'GiB', 'TiB'];
  let amount = value;
  let unit = -1;
  while (amount >= 1024 && unit < units.length - 1) { amount /= 1024; unit += 1; }
  return `${amount.toFixed(amount >= 10 ? 0 : 1)} ${units[unit]}`;
}

function duration(value: number): string {
  const seconds = Math.max(0, Math.floor(value));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export default function InstanceMetrics({ instanceId, status }: { instanceId: string; status: string }) {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let mounted = true;
    let inFlight = false;
    let controller: AbortController | null = null;
    const load = async () => {
      if (!mounted || inFlight || document.visibilityState !== 'visible' || !['ACTIVE', 'RUNNING'].includes(status)) return;
      inFlight = true;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller?.abort(), REQUEST_TIMEOUT_MS);
      try {
        const response = await apiFetch<{ metrics?: Metrics }>(`/api/instances/${encodeURIComponent(instanceId)}/metrics`, { cache: 'no-store', signal: controller.signal, headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' } });
        if (!response.metrics) throw new Error('Metrics unavailable');
        if (mounted) { setMetrics(response.metrics); setError(false); }
      } catch { if (mounted) setError(true); }
      finally { window.clearTimeout(timeout); inFlight = false; controller = null; }
    };
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { mounted = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); controller?.abort(); };
  }, [instanceId, status]);

  return <section className="card space-y-4 p-5" aria-label="Live database metrics">
    <div><h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)]">Live database metrics</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">Authoritative measurements from the assigned LioranDB instance.</p></div>
    {metrics ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[
        ['Health', display(metrics.health)], ['Availability', display(metrics.availability)], ['Databases', display(metrics.databaseCount)], ['Collections', display(metrics.collectionCount)],
        ['Documents', display(metrics.documentCount)], ['Storage', display(metrics.storageBytes, bytes)], ['Memory', display(metrics.memoryBytesUsed, bytes)], ['Connections', display(metrics.activeConnections)],
        ['Read throughput', display(metrics.readThroughput)], ['Write throughput', display(metrics.writeThroughput)], ['Uptime', display(metrics.uptimeSeconds, duration)], ['Engine', display(metrics.engineVersion)],
      ].map(([label, value]) => <div key={label} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3"><p className="text-[11px] text-[var(--muted)]">{label}</p><p className="mt-1 break-words font-mono text-sm font-semibold text-[var(--text-primary)]">{value}</p></div>)}
    </div> : <p role="status" className="text-xs text-[var(--text-secondary)]">{error ? 'Live metrics are unavailable. The database connection details remain available above.' : 'Loading live metrics…'}</p>}
    {metrics ? <p className="text-[11px] text-[var(--muted)]">Measured {new Date(metrics.measuredAt).toLocaleString()} · {metrics.freshness.replaceAll('_', ' ')}</p> : null}
  </section>;
}
