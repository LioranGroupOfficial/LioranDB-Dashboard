'use client';

import { apiErrorMessage } from '@/lib/api/client';
import { logoutAndNavigate, useAuthLifecycle } from '@/lib/auth/lifecycle';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LifeBuoy,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Database,
  X,
} from 'lucide-react';

const NAV = [
  { label: 'Tickets Queue', href: '/support-console', icon: LifeBuoy },
];

interface Props {
  email: string;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function SupportSidebar({ email: _email, mobileOpen, onMobileClose }: Props) {
  const pathname = usePathname();
  const auth = useAuthLifecycle();
  const [logoutError, setLogoutError] = useState('');
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('lioran_support_sidebar_collapsed') === 'true';
    }
    return false;
  });

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('lioran_support_sidebar_collapsed', String(next));
  }

  async function handleLogout() {
    if (auth.status === 'logging-out') return;
    setLogoutError('');
    try {
      await logoutAndNavigate();
    } catch (error) {
      setLogoutError(apiErrorMessage(error, 'Sign out failed. Please try again.'));
    }
  }

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden md:flex h-screen sticky top-0 shrink-0 border-r border-[var(--border)] bg-[var(--sidebar-bg)] flex-col z-20 transition-all duration-200 select-none ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {/* Brand Header */}
        <div className="h-14 shrink-0 flex items-center justify-between px-3.5 border-b border-[var(--border)]">
          {!collapsed ? (
            <Link href="/support-console" className="flex items-center gap-2.5 group">
              <div className="w-7 h-7 rounded-[6px] bg-[var(--surface-soft)] text-[var(--text-strong)] font-bold flex items-center justify-center border border-[var(--border)] shadow-xs overflow-hidden shrink-0">
                <img src="/favicon.ico" alt="LCS" className="w-4 h-4 object-contain" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-bold tracking-tight text-[var(--text-strong)] font-sans">
                  LCS
                </span>
                <span className="badge badge-default text-[9px] py-0 px-1 font-mono">
                  SUPPORT
                </span>
              </div>
            </Link>
          ) : (
            <div className="w-7 h-7 rounded-[6px] bg-[var(--surface-soft)] text-[var(--text-strong)] font-bold flex items-center justify-center mx-auto border border-[var(--border)] shadow-xs overflow-hidden">
              <img src="/favicon.ico" alt="LCS" className="w-4 h-4 object-contain" />
            </div>
          )}

          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-card)] transition-colors ${
              collapsed ? 'hidden' : 'block'
            }`}
            aria-label="Toggle sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        {collapsed && (
          <div className="py-2 flex justify-center border-b border-[var(--border)]">
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-card)] transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto p-2 space-y-1">
          {NAV.map((item) => {
            const active =
              item.href === '/support-console'
                ? pathname === '/support-console'
                : pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`sidebar-link ${active ? 'active' : ''} ${
                  collapsed ? 'justify-center px-0' : 'px-3.5'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    active ? 'text-[var(--on-primary)]' : 'text-[var(--muted)] group-hover:text-[var(--ink)]'
                  }`}
                />
                {!collapsed && (
                  <span className="text-xs font-medium truncate">{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sticky Bottom Actions */}
        <div className="p-3 border-t border-[var(--border)] mt-auto bg-[var(--sidebar-bg)]">
          <button
            onClick={handleLogout}
            disabled={auth.status === 'logging-out'}
            title={collapsed ? 'Sign out' : undefined}
            className={`sidebar-link w-full text-left text-red-500 hover:text-red-600 hover:bg-red-500/10 rounded-lg cursor-pointer ${
              collapsed ? 'justify-center px-0' : 'px-3.5'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0 text-red-500" />
            {!collapsed && <span className="text-xs font-medium">{auth.status === 'logging-out' ? 'Signing Out…' : 'Sign Out'}</span>}
          </button>
          {logoutError && !collapsed && <p className="mt-2 px-3 text-[11px] text-red-500" role="alert">{logoutError}</p>}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-[var(--sidebar-bg)] border-r border-[var(--border)] flex flex-col h-full z-50 select-none shadow-2xl">
            <div className="h-14 shrink-0 flex items-center justify-between px-4 border-b border-[var(--border)]">
              <Link
                href="/support-console"
                onClick={onMobileClose}
                className="flex items-center gap-2.5"
              >
                <div className="w-7 h-7 rounded-[6px] bg-[var(--surface-soft)] text-[var(--text-strong)] font-bold flex items-center justify-center border border-[var(--border)] shadow-xs overflow-hidden shrink-0">
                  <img src="/favicon.ico" alt="LCS" className="w-4 h-4 object-contain" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-bold tracking-tight text-[var(--text-strong)] font-sans">
                    LCS
                  </span>
                  <span className="badge badge-default text-[9px] py-0 px-1 font-mono">
                    SUPPORT
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={onMobileClose}
                className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-card)]"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-2 space-y-1">
              {NAV.map((item) => {
                const active =
                  item.href === '/support-console'
                    ? pathname === '/support-console'
                    : pathname.startsWith(item.href);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onMobileClose}
                    className={`sidebar-link ${active ? 'active' : ''} px-3.5`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        active ? 'text-[var(--on-primary)]' : 'text-[var(--muted)] group-hover:text-[var(--ink)]'
                      }`}
                    />
                    <span className="text-xs font-medium truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="p-3 border-t border-[var(--border)] mt-auto bg-[var(--sidebar-bg)]">
              <button
                onClick={handleLogout}
                disabled={auth.status === 'logging-out'}
                className="sidebar-link w-full text-left text-red-500 hover:text-red-600 hover:bg-red-500/10 px-3.5 rounded-lg cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0 text-red-500" />
                <span className="text-xs font-medium">{auth.status === 'logging-out' ? 'Signing Out…' : 'Sign Out'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
