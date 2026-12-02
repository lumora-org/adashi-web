'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft, BarChart3, ClipboardList, CreditCard, FileText, LayoutDashboard,
  LogOut, Menu, Receipt, ScrollText, Settings, ShieldAlert, ShieldCheck,
  Users, UsersRound, Wallet, X,
} from 'lucide-react';
import { useAuth } from '@/providers/providers';
import { Badge, Button, Card, LoadingState } from '@/components/ui';
import { Logo } from '@/components/layout/app-shell';
import { cn } from '@/lib/utils';

type NavLink = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; exact?: boolean };

const navGroups: { label: string; links: NavLink[] }[] = [
  {
    label: 'Platform',
    links: [
      { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
      { href: '/admin/users', label: 'Users', icon: Users },
      { href: '/admin/groups', label: 'Groups', icon: UsersRound },
      { href: '/admin/rounds', label: 'Rounds', icon: ClipboardList },
    ],
  },
  {
    label: 'Billing',
    links: [
      { href: '/admin/billing/purchases', label: 'Purchases', icon: CreditCard },
      { href: '/admin/billing/plans', label: 'Plans', icon: Receipt },
      { href: '/admin/billing/entitlements', label: 'Entitlements', icon: ShieldCheck },
    ],
  },
  {
    label: 'Oversight',
    links: [
      { href: '/admin/financial-oversight', label: 'Financial oversight', icon: Wallet },
      { href: '/admin/disputes', label: 'Disputes', icon: FileText },
      { href: '/admin/administrators', label: 'Administrators', icon: ShieldCheck },
      { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
      { href: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
      { href: '/admin/settings', label: 'Settings', icon: Settings },
    ],
  },
];

function roleLabel(role?: string) {
  return (role ?? 'ADMINISTRATOR').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function isActive(pathname: string, link: NavLink) {
  return link.exact ? pathname === link.href : pathname.startsWith(link.href);
}

function NavItems({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <>
      {navGroups.map((group) => (
        <div key={group.label} className="mb-4">
          <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted/70">{group.label}</p>
          <div className="space-y-0.5">
            {group.links.map((link) => {
              const Icon = link.icon;
              return (
                <Link key={link.href} href={link.href} onClick={onNavigate}
                  className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors', isActive(pathname, link) ? 'bg-brand-50 text-brand-700' : 'text-muted hover:bg-canvas hover:text-ink')}>
                  <Icon className="h-5 w-5 shrink-0" />{link.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

function AccessRestricted() {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas p-4">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-danger"><ShieldAlert className="h-7 w-7" /></div>
        <h1 className="mt-5 text-xl font-extrabold text-ink">Access restricted</h1>
        <p className="mt-2 text-sm text-muted">You need a platform administrator role to open this portal.</p>
        <Link href="/dashboard" className="mt-6 block"><Button fullWidth>Back to app</Button></Link>
      </Card>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = React.useState(false);

  React.useEffect(() => {
    if (pathname === '/admin/login') return;
    if (!isLoading && !isAuthenticated) router.replace('/admin/login');
  }, [pathname, isLoading, isAuthenticated, router]);

  if (pathname === '/admin/login') return <>{children}</>;
  if (isLoading || !isAuthenticated) return <div className="grid min-h-screen place-items-center"><LoadingState label="Preparing the admin portal…" /></div>;
  if (user?.platformRole === 'USER') return <AccessRestricted />;

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-line px-5">
          <Link href="/admin" className="flex items-center gap-2"><Logo /><span className="text-lg font-extrabold tracking-tight text-ink">Adashi</span></Link>
        </div>
        <div className="px-5 pt-4"><span className="rounded-full bg-navy-900 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Admin portal</span></div>
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation"><NavItems pathname={pathname} /></nav>
        <div className="space-y-1 border-t border-line p-3">
          <Link href="/dashboard" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-canvas hover:text-ink"><ArrowLeft className="h-5 w-5" />Back to app</Link>
          <button onClick={async () => { await logout(); router.replace('/admin/login'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-canvas hover:text-danger"><LogOut className="h-5 w-5" />Sign out</button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
            <button className="rounded-lg p-2 text-muted lg:hidden" aria-label="Open admin menu" onClick={() => setMenuOpen(true)}><Menu className="h-5 w-5" /></button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-bold uppercase tracking-wider text-brand-600">Admin portal</p>
              <p className="truncate text-sm font-bold text-ink">{user?.fullName ?? 'Administrator'}</p>
            </div>
            <Badge tone={user?.platformRole === 'SUPER_ADMIN' ? 'brand' : 'info'}>{roleLabel(user?.platformRole)}</Badge>
            <Link href="/dashboard" className="hidden sm:block"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4" />Back to app</Button></Link>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">{children}</main>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-40 bg-navy-900/40 lg:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) setMenuOpen(false); }}>
          <div className="h-full w-72 max-w-[85vw] overflow-y-auto bg-white p-4">
            <div className="mb-4 flex items-center justify-between">
              <span className="flex items-center gap-2 font-extrabold"><Logo />Adashi</span>
              <button onClick={() => setMenuOpen(false)} aria-label="Close admin menu"><X className="h-5 w-5" /></button>
            </div>
            <nav aria-label="Admin navigation"><NavItems pathname={pathname} onNavigate={() => setMenuOpen(false)} /></nav>
            <div className="mt-4 space-y-1 border-t border-line pt-4">
              <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted"><ArrowLeft className="h-5 w-5" />Back to app</Link>
              <button onClick={async () => { await logout(); router.replace('/admin/login'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-danger"><LogOut className="h-5 w-5" />Sign out</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
