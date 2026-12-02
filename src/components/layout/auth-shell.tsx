import Link from 'next/link';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/layout/app-shell';

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />
        <Link href="/" className="relative flex items-center gap-2"><Logo /><span className="text-xl font-extrabold">Adashi</span></Link>
        <div className="relative max-w-md">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-400">Group savings, made clear</p>
          <h2 className="mt-5 text-4xl font-extrabold leading-tight">Keep your group’s promises visible.</h2>
          <p className="mt-4 text-white/70">Track who contributed, who was verified, who is due a payout, and whether it was received â€” with a record everyone can trust.</p>
          <ul className="mt-8 space-y-3 text-sm text-white/80">{['One free Starter activation for every user', 'Rotational and target-based groups', 'Receipts, confirmations and disputes'].map((item) => <li key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-gold-400" />{item}</li>)}</ul>
        </div>
        <p className="relative text-xs text-white/50">Adashi records activity. It never holds your group’s funds.</p>
      </div>
      <div className="flex flex-col px-4 py-8 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between lg:invisible"><Link href="/" className="flex items-center gap-2"><Logo /><span className="font-extrabold text-ink">Adashi</span></Link></div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-brand-600"><ArrowLeft className="h-4 w-4" />Back to home</Link>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
