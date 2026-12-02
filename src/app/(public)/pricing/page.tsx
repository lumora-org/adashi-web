import Link from 'next/link';
import { ArrowRight, Check, Info } from 'lucide-react';
import { MarketingFooter, MarketingHeader, PageHero } from '@/components/layout/marketing';
import { Button, Card } from '@/components/ui';
import { PLANS } from '@/lib/constants';
import { formatCurrency } from '@/lib/utils';

export const metadata = { title: 'Pricing' };

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-canvas"><MarketingHeader />
      <main>
        <PageHero eyebrow="Pricing" title="Pay once per round, not every month" description="Every account starts with one free Starter activation for up to 10 members. Plans below are illustrative and are loaded from backend configuration." />
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {PLANS.map((plan) => (
              <Card key={plan.code} className={`flex flex-col p-6 ${plan.code === 'STANDARD' ? 'ring-2 ring-brand-500' : ''}`}>
                {plan.code === 'STANDARD' && <span className="mb-3 w-fit rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700">Most popular</span>}
                <h2 className="text-lg font-extrabold text-ink">{plan.name}</h2>
                <p className="mt-1 text-sm text-muted">{plan.description}</p>
                <p className="tabular mt-5 text-3xl font-extrabold text-ink">{plan.code === 'ENTERPRISE' ? 'Custom' : formatCurrency(plan.price, { decimals: false })}</p>
                <p className="text-xs text-muted">{plan.code === 'ENTERPRISE' ? 'Contact our team' : 'one-time per group round'}</p>
                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-muted">
                  <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-500" />Up to {plan.code === 'ENTERPRISE' ? 'a custom' : plan.code === 'STARTER' ? '10' : plan.code === 'STANDARD' ? '20' : '50'} members</li>
                  <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-500" />All contribution and payout tools</li>
                  <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-500" />Receipts, reports and audit history</li>
                  {plan.code === 'STARTER' && <li className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-500" />One free activation per user</li>}
                </ul>
                <Link href="/register" className="mt-6 block"><Button fullWidth variant={plan.code === 'STANDARD' ? 'primary' : 'outline'}>{plan.code === 'ENTERPRISE' ? 'Contact us' : 'Get started'}</Button></Link>
              </Card>
            ))}
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <Card className="p-5"><h3 className="font-bold text-ink">What is a round?</h3><p className="mt-2 text-sm leading-relaxed text-muted">A round is one operational cycle of your group. It has its own configuration and financial records. When it completes, your group remains with all its history and you can start a new round after a new purchase.</p></Card>
            <Card className="p-5"><h3 className="font-bold text-ink">Upgrading your plan</h3><p className="mt-2 text-sm leading-relaxed text-muted">If your member count grows beyond your plan, you pay only the price difference. An upgrade never resets contributions, payout order, membership history or round history.</p></Card>
          </div>
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-gold-400/40 bg-gold-100 p-4 text-sm text-[#7a5207]"><Info className="mt-0.5 h-4 w-4 shrink-0" /><p>Adashi does not hold your group’s contribution money. Plan payments are platform revenue and are always recorded separately from contributions and payouts.</p></div>
          <div className="mt-8 text-center"><Link href="/how-it-works"><Button variant="ghost">Understand the full workflow <ArrowRight className="h-4 w-4" /></Button></Link></div>
        </section>
      </main><MarketingFooter />
    </div>
  );
}
