'use client';

import { apiFetch, apiRequest as fetch, apiErrorMessage } from '@/lib/api/client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Users, Plus, KeyRound, Trash2, Copy, Check, AlertTriangle, Loader2, X, ShieldAlert } from 'lucide-react';

const MAX_USERS = 5;
const PLATFORM_ROLES = new Set(['admin', 'super_admin', 'superadmin', 'platform_admin', 'platformadmin', 'owner']);

export interface DatabaseUser {
  userId?: string;
  username: string;
  role?: string;
  roles?: string[];
  status?: string;
  createdAt: string | Date;
}

interface UserCapabilities {
  canCreate?: boolean;
  canDelete?: boolean;
  canRotatePassword?: boolean;
  canAssignRoles?: boolean;
  allowedRoles?: string[];
  maxUsers?: number;
}

interface Props { instanceId: string; initialUsers: DatabaseUser[]; instanceStatus: string; isFreeShared?: boolean }
type UserListResponse = { users: Array<Record<string, unknown>>; capabilities?: UserCapabilities };

function normalizeRole(role: unknown): string {
  const value = String(role || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (value === 'admin' || value === 'db_admin' || value === 'dbadmin' || value === 'databaseadmin' || value === 'database_admin') return 'database_admin';
  if (value === 'read' || value === 'readonly' || value === 'read_only') return 'read_only';
  if (value === 'readwrite' || value === 'read_write' || value === 'rw') return 'read_write';
  if (value === 'write' || value === 'writeonly' || value === 'write_only') return 'write_only';
  return value;
}

function isPlatformRole(role: string): boolean { return PLATFORM_ROLES.has(role.toLowerCase().replace(/[\s-]+/g, '_')); }

function mapUser(raw: Record<string, unknown>): DatabaseUser {
  if (typeof raw.username !== 'string' || !raw.username.trim()) throw new Error('The API returned an invalid database user.');
  const rawRoles = Array.isArray(raw.roles) ? raw.roles : raw.role ? [raw.role] : [];
  const roles = rawRoles.map(normalizeRole).filter((role) => role && !isPlatformRole(role));
  const role = normalizeRole(raw.role || roles[0] || 'database_admin');
  return {
    userId: typeof raw.userId === 'string' ? raw.userId : typeof raw.user_id === 'string' ? raw.user_id : typeof raw.id === 'string' ? raw.id : undefined,
    username: raw.username,
    role: isPlatformRole(role) ? 'database_admin' : role,
    roles: roles.length ? roles : [isPlatformRole(role) ? 'database_admin' : role],
    status: typeof raw.status === 'string' ? raw.status : raw.enabled === false || raw.is_active === false ? 'DISABLED' : 'ACTIVE',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : typeof raw.created_at === 'string' ? raw.created_at : '',
  };
}

function normalizeCapabilities(value: unknown): UserCapabilities | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const raw = value as Record<string, unknown>;
  const actions = raw.actions && typeof raw.actions === 'object' ? raw.actions as Record<string, unknown> : raw;
  const roles = raw.allowedRoles || raw.allowed_roles || raw.availableRoles || raw.available_roles;
  return {
    canCreate: typeof actions.canCreate === 'boolean' ? actions.canCreate : typeof actions.create === 'boolean' ? actions.create : typeof actions.create_user === 'boolean' ? actions.create_user : undefined,
    canDelete: typeof actions.canDelete === 'boolean' ? actions.canDelete : typeof actions.delete === 'boolean' ? actions.delete : typeof actions.delete_user === 'boolean' ? actions.delete_user : undefined,
    canRotatePassword: typeof actions.canRotatePassword === 'boolean' ? actions.canRotatePassword : typeof actions.rotatePassword === 'boolean' ? actions.rotatePassword : typeof actions.rotate_password === 'boolean' ? actions.rotate_password : undefined,
    canAssignRoles: typeof actions.canAssignRoles === 'boolean' ? actions.canAssignRoles : typeof actions.assignRoles === 'boolean' ? actions.assignRoles : typeof actions.assign_roles === 'boolean' ? actions.assign_roles : undefined,
    allowedRoles: Array.isArray(roles) ? roles.filter((role): role is string => typeof role === 'string') : undefined,
    maxUsers: typeof raw.maxUsers === 'number' ? raw.maxUsers : typeof raw.max_users === 'number' ? raw.max_users : undefined,
  };
}

function parseListResponse(response: unknown): UserListResponse {
  if (!response || typeof response !== 'object' || !Array.isArray((response as { users?: unknown }).users)) throw new Error('The database user service returned an invalid user list.');
  const value = response as { users: unknown[]; capabilities?: UserCapabilities };
  return { users: value.users.filter((user): user is Record<string, unknown> => Boolean(user && typeof user === 'object')), capabilities: normalizeCapabilities(value.capabilities) };
}

export default function DatabaseUsersManager({ instanceId, initialUsers, instanceStatus, isFreeShared = false }: Props) {
  const router = useRouter();
  const [users, setUsers] = useState<DatabaseUser[]>(initialUsers.map((user) => mapUser(user as unknown as Record<string, unknown>)));
  const [capabilities, setCapabilities] = useState<UserCapabilities>({});
  const [loading, setLoading] = useState(false); const [loadingUsers, setLoadingUsers] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false); const [newUsername, setNewUsername] = useState(''); const [newRole, setNewRole] = useState('read_write');
  const [actionError, setActionError] = useState<string | null>(null); const [userToDelete, setUserToDelete] = useState<string | null>(null);
  const [oneTimeSecret, setOneTimeSecret] = useState<{ username: string; password: string; title: string } | null>(null); const [copied, setCopied] = useState(false);

  const allowedRoles = useMemo(() => {
    const roles = (capabilities.allowedRoles || ['read_write', 'read_only', 'write_only', 'database_admin']).map(normalizeRole).filter((role) => role && !isPlatformRole(role));
    return Array.from(new Set(roles));
  }, [capabilities.allowedRoles]);
  const maxUsers = Math.min(MAX_USERS, Math.max(1, capabilities.maxUsers || MAX_USERS));
  const isActive = instanceStatus === 'ACTIVE' || instanceStatus === 'RUNNING';
  const canCreate = !isFreeShared && capabilities.canCreate !== false; const canDelete = !isFreeShared && capabilities.canDelete !== false;
  const canRotate = capabilities.canRotatePassword !== false; const canAssignRoles = capabilities.canAssignRoles === true;

  const refreshUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const response = parseListResponse(await apiFetch<UserListResponse>(`/api/instances/${encodeURIComponent(instanceId)}/users`, { cache: 'no-store' }));
      setUsers(response.users.map(mapUser)); setCapabilities(response.capabilities || {}); setActionError(null);
    } catch (error) { setActionError(apiErrorMessage(error, 'Database users are temporarily unavailable.')); throw error; }
    finally { setLoadingUsers(false); }
  }, [instanceId]);

  useEffect(() => { void refreshUsers().catch(() => undefined); }, [refreshUsers]);
  useEffect(() => { setUsers(initialUsers.map((user) => mapUser(user as unknown as Record<string, unknown>))); }, [initialUsers]);

  const showCredential = (data: Record<string, unknown>, username: string, title: string) => {
    const password = typeof data.generatedPassword === 'string' ? data.generatedPassword : typeof data.password === 'string' ? data.password : '';
    if (password) setOneTimeSecret({ username, password, title });
  };
  const mutateAndRefresh = async (request: () => Promise<Response>) => {
    setLoading(true); setActionError(null);
    try {
      const response = await request(); const data = await response.json().catch(() => ({})) as Record<string, unknown>;
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Database user action failed.');
      await refreshUsers(); router.refresh(); return data;
    } catch (error) { setActionError(apiErrorMessage(error, error instanceof Error ? error.message : 'Database user action failed.')); throw error; }
    finally { setLoading(false); }
  };

  const createUser = async (event: React.FormEvent) => {
    event.preventDefault(); const username = newUsername.trim(); if (!username || users.length >= maxUsers) return;
    try { const data = await mutateAndRefresh(() => fetch(`/api/instances/${encodeURIComponent(instanceId)}/users`, { method: 'POST', body: { username, role: newRole, roles: [newRole] } })); showCredential(data, username, 'New Database User Created'); setNewUsername(''); setShowCreateModal(false); } catch { /* rendered above */ }
  };
  const rotatePassword = async (user: DatabaseUser) => {
    if (!confirm(`Generate a new password for database user "${user.username}"?`)) return;
    try { const data = await mutateAndRefresh(() => fetch(`/api/instances/${encodeURIComponent(instanceId)}/users/${encodeURIComponent(user.userId || user.username)}`, { method: 'POST' })); showCredential(data, user.username, 'Database User Password Reset'); } catch { /* rendered above */ }
  };
  const assignRole = async (user: DatabaseUser, role: string) => {
    if (!role || role === user.role) return;
    try { await mutateAndRefresh(() => fetch(`/api/instances/${encodeURIComponent(instanceId)}/users/${encodeURIComponent(user.userId || user.username)}`, { method: 'PATCH', body: { role, roles: [role] } })); } catch { /* rendered above */ }
  };
  const deleteUser = async () => {
    if (!userToDelete) return;
    try { await mutateAndRefresh(() => fetch(`/api/instances/${encodeURIComponent(instanceId)}/users/${encodeURIComponent(userToDelete)}`, { method: 'DELETE' })); setUserToDelete(null); } catch { /* rendered above */ }
  };
  const copySecret = async () => { if (!oneTimeSecret) return; await navigator.clipboard.writeText(oneTimeSecret.password); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  return <div className="card space-y-4">
    {actionError ? <div className="flex items-start justify-between gap-2 rounded-[7px] border-2 border-[var(--border)] bg-[var(--surface-soft)] p-3.5 text-xs text-[var(--text-strong)]" role="alert"><span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" />{actionError}</span><button type="button" onClick={() => setActionError(null)}><X className="h-4 w-4" /></button></div> : null}
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h2 className="flex items-center gap-2 text-sm font-bold text-[var(--text-strong)]"><Users className="h-4 w-4" />Database Users &amp; Access Control</h2><span className="rounded-[4px] border border-[var(--border)] bg-[var(--surface-soft)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--text-strong)]">{users.length}/{isFreeShared ? 1 : maxUsers} User{isFreeShared ? '' : 's'}</span></div><p className="mt-0.5 text-xs text-[var(--text-secondary)]">{isFreeShared ? 'Free Shared databases have one tenant user. You can change its password when needed.' : 'Manage authenticated users (max 5). Passwords are only shown once after an authorized credential action.'}</p></div>{isActive && canCreate ? <button type="button" onClick={() => setShowCreateModal(true)} disabled={loading || users.length >= maxUsers} className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"><Plus className="h-3.5 w-3.5" />{users.length >= maxUsers ? `Limit Reached (${maxUsers}/${maxUsers})` : 'Create Database User'}</button> : null}</div>
    <div className="overflow-hidden rounded-[7px] border border-[var(--border)]"><table className="w-full text-left text-xs"><thead className="border-b border-[var(--border)] bg-[var(--surface-soft)] font-mono uppercase text-[var(--text-muted)]"><tr><th className="px-4 py-2.5 font-medium">Username</th><th className="px-4 py-2.5 font-medium">Role</th><th className="px-4 py-2.5 font-medium">Password</th><th className="px-4 py-2.5 font-medium">Created Date</th><th className="px-4 py-2.5 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y divide-[var(--border)] font-mono">
      {loadingUsers && users.length === 0 ? <tr><td colSpan={5} className="py-6 text-center text-[var(--text-muted)]">Loading database users…</td></tr> : users.map((user) => <tr key={user.userId || user.username} className="transition-colors hover:bg-[var(--surface-soft)]"><td className="px-4 py-2.5 font-semibold text-[var(--text-strong)]">{user.username}{user.username.toLowerCase() === 'admin' ? <span className="ml-1.5 text-[10px] font-normal text-[var(--text-muted)]">(primary)</span> : null}</td><td className="px-4 py-2.5 text-[var(--text-muted)]">{canAssignRoles ? <select value={user.role || ''} onChange={(event) => void assignRole(user, event.target.value)} disabled={loading} className="input-field py-1 font-mono text-[11px]">{allowedRoles.map((role) => <option key={role} value={role}>{role}</option>)}</select> : (user.role || 'database_admin')}</td><td className="px-4 py-2.5 text-[var(--text-muted)]">••••••••••••••••</td><td className="px-4 py-2.5 text-[var(--text-muted)]">{user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Date unavailable'}</td><td className="px-4 py-2.5 text-right"><div className="inline-flex items-center gap-2">{isActive && canRotate ? <button type="button" onClick={() => void rotatePassword(user)} disabled={loading} className="btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs disabled:opacity-50"><KeyRound className="h-3 w-3" />{isFreeShared ? 'Change Password' : 'Reset Password'}</button> : null}{canDelete && user.username.toLowerCase() !== 'admin' ? <button type="button" onClick={() => setUserToDelete(user.userId || user.username)} disabled={loading} title="Delete user" className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--text-strong)] disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /></button> : null}</div></td></tr>)}
      {!loadingUsers && users.length === 0 && !actionError ? <tr><td colSpan={5} className="py-6 text-center text-[var(--text-muted)]">No database users configured.</td></tr> : null}
    </tbody></table></div>
    {showCreateModal ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div className="w-full max-w-md space-y-4 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl"><div className="flex items-center justify-between"><h3 className="text-base font-bold text-[var(--text-strong)]">Create Database User</h3><button type="button" onClick={() => setShowCreateModal(false)}><X className="h-5 w-5" /></button></div><form onSubmit={createUser} className="space-y-4"><div><label className="label mb-1.5">Username</label><input value={newUsername} onChange={(event) => setNewUsername(event.target.value)} required className="input-field font-mono text-xs" placeholder="e.g. app_backend_user" /></div><div><label className="label mb-1.5">Database role</label><select value={newRole} onChange={(event) => setNewRole(event.target.value)} className="input-field font-mono text-xs">{allowedRoles.map((role) => <option key={role} value={role}>{role}</option>)}</select></div><div className="flex justify-end gap-2 border-t border-[var(--border)] pt-2"><button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary px-3.5 py-2 text-xs">Cancel</button><button type="submit" disabled={loading || !newUsername.trim()} className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-50">{loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}Generate Password &amp; Create</button></div></form></div></div> : null}
    {oneTimeSecret ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div className="w-full max-w-lg space-y-5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"><div className="flex items-start gap-3"><ShieldAlert className="mt-1 h-5 w-5 shrink-0" /><div><h3 className="text-base font-bold text-[var(--text-strong)]">{oneTimeSecret.title}</h3><p className="mt-0.5 text-xs text-[var(--text-secondary)]">User: <strong className="font-mono">{oneTimeSecret.username}</strong></p></div></div><p className="rounded-[7px] border border-[var(--border)] bg-[var(--surface-soft)] p-3.5 text-xs text-[var(--text-secondary)]">Copy this password now. It is available only from this authorized credential response.</p><div className="flex items-center gap-2 break-all rounded-[7px] border border-[var(--border)] bg-[var(--surface-soft)] p-3 font-mono text-sm font-bold text-[var(--text-strong)]"><span className="flex-1">{oneTimeSecret.password}</span><button type="button" onClick={() => void copySecret()} className="btn-secondary inline-flex shrink-0 items-center gap-1 px-3 py-1 text-xs">{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{copied ? 'Copied' : 'Copy'}</button></div><div className="flex justify-end border-t border-[var(--border)] pt-2"><button type="button" onClick={() => setOneTimeSecret(null)} className="btn-primary px-6 py-2 text-xs">I have saved this password</button></div></div></div> : null}
    {userToDelete ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div className="w-full max-w-md space-y-4 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl"><h3 className="flex items-center gap-2 text-sm font-bold"><AlertTriangle className="h-4 w-4" />Delete Database User</h3><p className="text-xs text-[var(--text-secondary)]">This permanently removes the non-primary database user and its access.</p><div className="flex justify-end gap-2 border-t border-[var(--border)] pt-2"><button type="button" onClick={() => setUserToDelete(null)} className="btn-secondary px-3 py-1.5 text-xs">Cancel</button><button type="button" onClick={() => void deleteUser()} disabled={loading} className="btn-primary px-3 py-1.5 text-xs disabled:opacity-50">Delete User</button></div></div></div> : null}
  </div>;
}
