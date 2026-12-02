import Link from 'next/link';
import { ArrowRight, CheckCircle2, HeartHandshake, ShieldCheck, Target, Users } from 'lucide-react';
import { MarketingFooter, MarketingHeader, PageHero } from '@/components/layout/marketing';
import { Button, Card } from '@/components/ui';

export const metadata = { title: 'About Adashi' };

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-canvas"><MarketingHeader />
      <main>
        <PageHero eyebrow="About us" title="Adashi is about trust you can see" description="Traditional contribution groups work because people trust each other. We built a tool that makes that trust visible, without taking control of the money." />
        <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <p className="text-lg leading-relaxed text-ink">Adashi helps Nigerian communities organise, participate in and manage group contribution and savings arrangements. It keeps a clear, shared record of who contributed, what has been verified, who is due a payout and whether it was received.</p>
          <p className="mt-4 leading-relaxed text-muted">One account can organise several groups and participate in others. Groups keep their identity across rounds, so completed rounds remain available as history while new rounds start fresh with their own rules, plan and records.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { icon: Users, title: 'For every member', text: 'See what you contributed, what is outstanding, and when you can expect a payout.' },
              { icon: ShieldCheck, title: 'For organisers', text: 'Verify reported payments, manage beneficiary order and keep disputes and settlements clear.' },
              { icon: Target, title: 'For every group', text: 'Rotational or target-based — the same clarity, the same safeguards.' },
            ].map((item) => <Card key={item.title} className="p-5"><item.icon className="h-6 w-6 text-brand-500" /><h2 className="mt-4 font-bold text-ink">{item.title}</h2><p className="mt-1.5 text-sm text-muted">{item.text}</p></Card>)}
          </div>
          <div className="mt-12 rounded-2xl border border-line bg-white p-6">
            <div className="flex items-center gap-2 text-brand-600"><HeartHandshake className="h-5 w-5" /><h2 className="font-bold">What we deliberately do not do</h2></div>
            <ul className="mt-4 grid gap-2 text-sm text-muted sm:grid-cols-2">{['Hold or custody group funds', 'Run an internal wallet or spendable balance', 'Pretend an uploaded receipt is verified bank settlement', 'Let an organiser silently edit financial history'].map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-brand-500" />{item}</li>)}</ul>
          </div>
          <div className="mt-10 text-center"><Link href="/how-it-works"><Button>See how it works <ArrowRight className="h-4 w-4" /></Button></Link></div>
        </section>
      </main><MarketingFooter />
    </div>
  );
}
