'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Logo } from '@/components/layout/app-shell';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

const links = [
  { href: '/about', label: 'About' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/features', label: 'Features' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
];

export function MarketingHeader() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2"><Logo /><span className="text-lg font-extrabold tracking-tight text-ink">Adashi</span></Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Public navigation">
          {links.map((link) => <Link key={link.href} href={link.href} className={cn('rounded-lg px-3 py-2 text-sm font-medium', pathname === link.href ? 'bg-brand-50 text-brand-700' : 'text-muted hover:text-ink')}>{link.label}</Link>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login"><Button variant="ghost" size="sm">Sign in</Button></Link>
          <Link href="/register"><Button size="sm">Create free group <ArrowRight className="h-4 w-4" /></Button></Link>
        </div>
        <button className="rounded-lg p-2 text-muted md:hidden" aria-label="Toggle menu" onClick={() => setOpen((value) => !value)}>{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      </div>
      {open && (
        <div className="border-t border-line bg-white px-4 py-3 md:hidden">
          <nav className="grid gap-1">{links.map((link) => <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-canvas">{link.label}</Link>)}</nav>
          <div className="mt-3 grid grid-cols-2 gap-2"><Link href="/login"><Button variant="outline" fullWidth>Sign in</Button></Link><Link href="/register"><Button fullWidth>Get started</Button></Link></div>
        </div>
      )}
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="flex items-center gap-2"><Logo /><span className="text-lg font-extrabold text-ink">Adashi</span></Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">Bringing traditional group savings into a clear, accountable digital experience for Nigerian communities.</p>
          </div>
          <div><p className="text-sm font-bold text-ink">Explore</p><div className="mt-3 grid gap-2 text-sm text-muted">{links.map((link) => <Link key={link.href} href={link.href} className="hover:text-brand-600">{link.label}</Link>)}</div></div>
          <div><p className="text-sm font-bold text-ink">Account</p><div className="mt-3 grid gap-2 text-sm text-muted"><Link href="/login" className="hover:text-brand-600">Sign in</Link><Link href="/register" className="hover:text-brand-600">Create an account</Link><Link href="/admin/login" className="hover:text-brand-600">Administrator portal</Link><Link href="/profile" className="hover:text-brand-600">Profile & settings</Link></div></div>
          <div><p className="text-sm font-bold text-ink">Legal</p><div className="mt-3 grid gap-2 text-sm text-muted"><Link href="/privacy" className="hover:text-brand-600">Privacy policy</Link><Link href="/terms" className="hover:text-brand-600">Terms and conditions</Link><Link href="/contact" className="hover:text-brand-600">Contact support</Link></div></div>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-xs text-muted">
          <p>© {new Date().getFullYear()} Adashi. All rights reserved.</p>
          <p>Adashi records group activity. It does not hold or custody group funds.</p>
        </div>
      </div>
    </footer>
  );
}

export function PageHero({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <section className="bg-gradient-to-b from-brand-50 to-canvas py-14 sm:py-20">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{eyebrow}</p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">{description}</p>
      </div>
    </section>
  );
}
