import { requireApiSession } from '@/lib/api/session';
import { connectToDatabase, AuditLog, ObjectId } from '@/lib/db';
import Link from 'next/link';

export const metadata = { title: 'Audit Log — Admin' };

interface AuditCursor {
  createdAt: string;
  id: string;
}

function decodeCursor(value: string | undefined): AuditCursor | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Partial<AuditCursor>;
    if (typeof parsed.createdAt !== 'string' || typeof parsed.id !== 'string' || !ObjectId.isValid(parsed.id)) return null;
    const date = new Date(parsed.createdAt);
    return Number.isNaN(date.getTime()) ? null : { createdAt: date.toISOString(), id: parsed.id };
  } catch {
    return null;
  }
}

function encodeCursor(cursor: AuditCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  await requireApiSession(['admin']);
  await connectToDatabase();

  const cursor = decodeCursor((await searchParams).cursor);
  const filter = cursor
    ? {
        $or: [
          { createdAt: { $lt: new Date(cursor.createdAt) } },
          { createdAt: new Date(cursor.createdAt), _id: { $lt: new ObjectId(cursor.id) } },
        ],
      }
    : {};

  const fetchedLogs = await AuditLog.find(filter)
    .populate('actorId', 'email role')
    .sort({ createdAt: -1, _id: -1 })
    .limit(11)
    .lean();
  const hasNextPage = fetchedLogs.length > 10;
  const logs = fetchedLogs.slice(0, 10);
  const lastLog = logs[logs.length - 1];
  const nextCursor = hasNextPage && lastLog
    ? encodeCursor({ createdAt: new Date(lastLog.createdAt).toISOString(), id: lastLog._id.toString() })
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">System Audit Log</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Immutable, append-only security and administrative audit trail (10 entries per page)
          </p>
        </div>
      </div>

      <div className="card overflow-x-auto w-full">
        <table className="w-full text-left text-xs min-w-[700px]">
          <thead>
            <tr className="border-b border-[var(--border)] text-[var(--text-muted)] uppercase">
              <th className="pb-3 font-medium">Timestamp (IST)</th>
              <th className="pb-3 font-medium">Action</th>
              <th className="pb-3 font-medium">Actor</th>
              <th className="pb-3 font-medium">Target Entity</th>
              <th className="pb-3 font-medium">IP Address</th>
              <th className="pb-3 font-medium">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)] font-mono">
            {logs.map((log) => {
              const actor = log.actorId as unknown as { _id: string; email: string; role: string } | null;
              return (
                <tr key={log._id.toString()} className="hover:bg-[var(--surface-2)]/50 transition-colors">
                  <td className="py-2.5 text-[var(--text-muted)] whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </td>
                  <td className="py-2.5">
                    <span className="badge badge-default font-bold text-[10px]">{log.action}</span>
                  </td>
                  <td className="py-2.5 text-[var(--text-secondary)]">
                    {actor?.email || log.actorRole || 'system'}
                  </td>
                  <td className="py-2.5 text-[var(--text-secondary)]">
                    {log.entityType ? `${log.entityType}:${(log.entityId || '').slice(-6)}` : '—'}
                  </td>
                  <td className="py-2.5 text-[var(--text-muted)]">{log.ip || '—'}</td>
                  <td className="py-2.5 text-[var(--text-muted)] max-w-xs truncate">
                    {log.metadata ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              );
            })}
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-sm font-sans text-[var(--text-secondary)]">
                  No audit logs recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {nextCursor && (
        <div className="flex justify-end">
          <Link href={`/admin/audit?cursor=${encodeURIComponent(nextCursor)}`} className="btn-secondary px-3 py-2 text-xs">
            Next page
          </Link>
        </div>
      )}
    </div>
  );
}

