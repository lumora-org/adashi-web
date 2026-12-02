'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Bell, ChevronDown, CreditCard, FileText, Home, LayoutDashboard, LogOut, Menu,
  PieChart, ReceiptText, Settings, Users, Wallet, X,
} from 'lucide-react';
import { useAuth } from '@/providers/providers';
import { api } from '@/lib/api/client';
import { Avatar, Badge, LoadingState } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { Group } from '@/types';

const sidebarLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/groups', label: 'My Groups', icon: Users },
  { href: '/groups?filter=ACTIVE', label: 'Contributions', icon: Wallet },
  { href: '/payouts', label: 'Payouts', icon: CreditCard },
  { href: '/withdrawals', label: 'Withdrawals', icon: FileText },
  { href: '/receipts', label: 'Receipts', icon: ReceiptText },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/groups?filter=COMPLETED', label: 'Reports', icon: PieChart },
  { href: '/profile', label: 'Settings', icon: Settings },
];

const mobileLinks = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/groups', label: 'Groups', icon: Users },
  { href: '/groups?filter=ACTIVE', label: 'Activity', icon: Wallet },
  { href: '/notifications', label: 'Alerts', icon: Bell },
  { href: '/profile', label: 'Profile', icon: Settings },
];

export function AppShell({ children, title, subtitle, actions }: { children: React.ReactNode; title?: string; subtitle?: string; actions?: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [switcherOpen, setSwitcherOpen] = React.useState(false);

  const groupsQuery = useQuery({
    queryKey: ['groups'],
    queryFn: async () => (await api.get<Group[]>('/groups')).data ?? [],
    enabled: isAuthenticated,
  });
  const unreadQuery = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: async () => (await api.get<{ unreadCount: number }>('/notifications/unread-count')).data?.unreadCount ?? 0,
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });

  React.useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isLoading, isAuthenticated, router, pathname]);

  if (isLoading || !isAuthenticated) return <div className="grid min-h-screen place-items-center"><LoadingState label="Preparing your workspace…" /></div>;

  const activeGroup = groupsQuery.data?.find((group) => pathname.includes(`/groups/${group.id}`));

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 items-center gap-2 px-5">
          <Link href="/dashboard" className="flex items-center gap-2">
            <Logo />
            <span className="text-lg font-extrabold tracking-tight text-ink">Adashi</span>
          </Link>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {sidebarLinks.map((link) => {
            const active = link.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(link.href.split('?')[0]) && !link.href.includes('?');
            const Icon = link.icon;
            return (
              <Link key={link.label} href={link.href} className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors', active ? 'bg-brand-50 text-brand-700' : 'text-muted hover:bg-canvas hover:text-ink')}>
                <Icon className="h-5 w-5" />{link.label}
              </Link>
            );
          })}
          {user?.platformRole !== 'USER' && (
            <Link href="/admin" className="mt-4 flex items-center gap-3 rounded-xl border-t border-line px-3 pt-4 text-sm font-medium text-muted hover:text-ink">
              <PieChart className="h-5 w-5" />Admin portal
            </Link>
          )}
        </nav>
        <div className="border-t border-line p-3">
          <button onClick={async () => { await logout(); router.replace('/login'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-canvas hover:text-danger">
            <LogOut className="h-5 w-5" />Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
            <button className="rounded-lg p-2 text-muted lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu className="h-5 w-5" /></button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {title && <h1 className="truncate text-base font-bold text-ink sm:text-lg">{title}</h1>}
                {activeGroup && (
                  <div className="relative hidden sm:block">
                    <button onClick={() => setSwitcherOpen((value) => !value)} className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                      {activeGroup.name}<ChevronDown className="h-3.5 w-3.5" />
                    </button>
                    {switcherOpen && <GroupSwitcher groups={groupsQuery.data ?? []} onClose={() => setSwitcherOpen(false)} currentId={activeGroup.id} />}
                  </div>
                )}
              </div>
              {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
            </div>
            {actions}
            <Link href="/notifications" className="relative rounded-xl p-2 text-muted hover:bg-canvas" aria-label="Notifications">
              <Bell className="h-5 w-5" />
              {(unreadQuery.data ?? 0) > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unreadQuery.data}</span>}
            </Link>
            <Link href="/profile" className="hidden sm:block"><Avatar name={user?.fullName} size="sm" /></Link>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Mobile navigation">
        {mobileLinks.map((link) => {
          const active = pathname === link.href.split('?')[0];
          const Icon = link.icon;
          return (
            <Link key={link.label} href={link.href} className={cn('flex min-w-16 flex-col items-center gap-1 py-2.5 text-[10px] font-semibold', active ? 'text-brand-600' : 'text-muted')}>
              <Icon className="h-5 w-5" />{link.label}
            </Link>
          );
        })}
      </nav>

      {menuOpen && (
        <div className="fixed inset-0 z-40 bg-navy-900/40 lg:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) setMenuOpen(false); }}>
          <div className="h-full w-72 max-w-[85vw] overflow-y-auto bg-white p-4">
            <div className="mb-4 flex items-center justify-between"><span className="flex items-center gap-2 font-extrabold"><Logo />Adashi</span><button onClick={() => setMenuOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button></div>
            <nav className="space-y-1">
              {sidebarLinks.map((link) => {
                const Icon = link.icon;
                return <Link key={link.label} href={link.href} onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted hover:bg-canvas"><Icon className="h-5 w-5" />{link.label}</Link>;
              })}
              {user?.platformRole !== 'USER' && <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted"><PieChart className="h-5 w-5" />Admin portal</Link>}
              <button onClick={async () => { await logout(); router.replace('/login'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-danger"><LogOut className="h-5 w-5" />Sign out</button>
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}

function GroupSwitcher({ groups, currentId, onClose }: { groups: Group[]; currentId: string; onClose: () => void }) {
  return (
    <div className="absolute right-0 top-9 z-30 w-64 rounded-xl border border-line bg-white p-2 shadow-xl">
      <p className="px-2 py-1.5 text-xs font-semibold uppercase text-muted">Switch group</p>
      {groups.map((group) => (
        <Link key={group.id} href={`/groups/${group.id}`} onClick={onClose} className={cn('flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm', group.id === currentId ? 'bg-brand-50 text-brand-700' : 'hover:bg-canvas')}>
          <span className="truncate font-medium">{group.name}</span>
          <Badge tone={group.myRole === 'ORGANISER' ? 'brand' : 'neutral'}>{group.myRole === 'ORGANISER' ? 'Organiser' : 'Member'}</Badge>
        </Link>
      ))}
      <Link href="/groups" onClick={onClose} className="mt-1 block border-t border-line px-2 pt-2 text-sm font-semibold text-brand-600">View all groups</Link>
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-white', className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 9a8 5 0 0 1 16 0c0 3-3 5-7 6l-2 4-3-3" /><circle cx="9" cy="9" r=".8" fill="currentColor" /><circle cx="12" cy="9" r=".8" fill="currentColor" /><circle cx="15" cy="9" r=".8" fill="currentColor" /></svg>
    </span>
  );
}
