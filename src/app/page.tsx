import Link from 'next/link';
import {
  ArrowRight, BadgeCheck, CalendarClock, CheckCircle2, CircleDollarSign, ClipboardCheck,
  HandCoins, LockKeyhole, ReceiptText, ShieldCheck, Sparkles, Target, Users, Wallet,
} from 'lucide-react';
import { MarketingFooter, MarketingHeader } from '@/components/layout/marketing';
import { FaqRow } from '@/components/features/faq-row';
import { Button, Card } from '@/components/ui';
import { FAQ_ITEMS, FREQUENCIES, PLANS } from '@/lib/constants';
import { formatCurrency } from '@/lib/utils';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <MarketingHeader />
      <main>
        <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-canvas to-canvas">
          <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-100/60 blur-3xl" />
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-16">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-brand-700 shadow-sm ring-1 ring-line"><Sparkles className="h-3.5 w-3.5" /> Built for Nigerian contribution groups</span>
              <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">Manage Your Adashi Groups <span className="text-brand-500">With Confidence.</span></h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">Organise contributions, track payments, manage payout turns, and keep transparent financial records â€” all in one place.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/register"><Button size="lg" fullWidth>Create Your Free Group <ArrowRight className="h-4 w-4" /></Button></Link>
                <Link href="/how-it-works"><Button size="lg" variant="outline" fullWidth>Explore How It Works</Button></Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted">
                {['One free Starter activation', 'Up to 10 members', 'No wallet or fund custody'].map((item) => <span key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-500" />{item}</span>)}
              </div>
            </div>
            <DashboardPreview />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading eyebrow="How it works" title="Three steps to a better Adashi" description="Set up your group once, then let the platform keep the records clear for everyone." />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              { icon: Users, title: '1. Create your group', text: 'Choose rotational or target-based savings, set your rules and invite your members.' },
              { icon: ClipboardCheck, title: '2. Track contributions', text: 'Members report payments outside the platform. You review the evidence and verify each one.' },
              { icon: CircleDollarSign, title: '3. Follow every payout', text: 'See who is due next, mark payouts as sent, and record confirmation with a full audit trail.' },
            ].map((step) => (
              <Card key={step.title} className="p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600"><step.icon className="h-5 w-5" /></span>
                <h3 className="mt-4 text-base font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHeading eyebrow="Two ways to save" title="Built around how Adashi really works" description="Choose the model that matches your group’s agreement. Both keep the same clear records and safeguards." />
            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              <Card className="overflow-hidden p-6 sm:p-8">
                <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><HandCoins className="h-6 w-6" /></span><div><h3 className="text-xl font-extrabold text-ink">Rotational Adashi</h3><p className="text-sm text-muted">A beneficiary every cycle</p></div></div>
                <p className="mt-5 text-sm leading-relaxed text-muted">Members contribute on a schedule and each cycle’s collected contributions go to one designated beneficiary, following the order everyone agreed to.</p>
                <div className="mt-5 flex flex-wrap gap-2">{FREQUENCIES.map((frequency) => <span key={frequency.value} className="rounded-full bg-canvas px-3 py-1.5 text-xs font-semibold text-muted">{frequency.label}</span>)}</div>
                <ul className="mt-6 space-y-2.5 text-sm text-muted">{['Agreed beneficiary order before the round starts', 'Cycle timeline and outstanding members', 'Receipt and confirmation for every payout'].map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-brand-500" />{item}</li>)}</ul>
              </Card>
              <Card className="overflow-hidden p-6 sm:p-8">
                <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold-100 text-gold-500"><Target className="h-6 w-6" /></span><div><h3 className="text-xl font-extrabold text-ink">Target-Based Adashi</h3><p className="text-sm text-muted">One shared goal, equal shares</p></div></div>
                <p className="mt-5 text-sm leading-relaxed text-muted">Everyone saves towards a shared target. When it is reached and the organiser approves the calculation, the distributable amount is shared equally among eligible members.</p>
                <div className="mt-6 rounded-xl bg-canvas p-4">
                  <div className="flex justify-between text-xs font-semibold text-muted"><span>Verified savings</span><span>65%</span></div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-navy-50"><div className="h-full w-[65%] rounded-full bg-brand-500" /></div>
                  <div className="mt-3 flex justify-between text-sm font-bold text-ink"><span>â‚¦650,000</span><span className="text-muted">of â‚¦1,000,000</span></div>
                </div>
                <ul className="mt-6 space-y-2.5 text-sm text-muted">{['Different contribution amounts where rules allow', 'Equal distribution with transparent rounding', 'Organiser approval before any distribution'].map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-brand-500" />{item}</li>)}</ul>
              </Card>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading eyebrow="Platform features" title="Everything your group needs to stay accountable" description="Clear records for members, useful tools for organisers, and strict boundaries for platform administrators." />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Users, title: 'Multiple groups', text: 'Organise some groups and join others with one account. Permissions depend on each group.' },
              { icon: CalendarClock, title: 'Schedules & cycles', text: 'Daily through monthly schedules with generated cycles and a visible beneficiary timeline.' },
              { icon: ShieldCheck, title: 'Verified records', text: 'A reported payment never counts as verified money. Evidence and decisions stay in the history.' },
              { icon: ReceiptText, title: 'Receipts & disputes', text: 'Every payout marked sent gets a receipt. Members can confirm or dispute within clear rules.' },
              { icon: ClipboardCheck, title: 'Withdrawals', text: 'Settlements calculated from verified contributions, prior payouts and outstanding obligations.' },
              { icon: LockKeyhole, title: 'Private by design', text: 'Members see their own figures; organisers see their group. No internal wallet or fund custody.' },
            ].map((feature) => (
              <Card key={feature.title} className="p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><feature.icon className="h-5 w-5" /></span><h3 className="mt-4 font-bold text-ink">{feature.title}</h3><p className="mt-1.5 text-sm leading-relaxed text-muted">{feature.text}</p></Card>
            ))}
          </div>
        </section>

        <section className="bg-navy-900 py-16 text-white sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-400">Trust & transparency</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-extrabold sm:text-4xl">Clear records. No hidden money. No surprises.</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                { title: 'You stay in control', text: 'Contributions are paid directly between members using the groupâ€™s chosen collection method. Adashi never holds your groupâ€™s funds.' },
                { title: 'Every change is recorded', text: 'Verification, payout confirmation, organiser overrides and disputes keep an audit trail with actors, reasons and timestamps.' },
                { title: 'Confirmation is explicit', text: 'A payout is only confirmed by the beneficiary â€” or by an organiser after 48 hours with a documented reason that is always labelled as such.' },
              ].map((item) => <div key={item.title} className="rounded-2xl border border-white/10 bg-white/5 p-6"><BadgeCheck className="h-6 w-6 text-gold-400" /><h3 className="mt-4 font-bold">{item.title}</h3><p className="mt-2 text-sm leading-relaxed text-white/70">{item.text}</p></div>)}
            </div>
          </div>
        </section>

        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">Pricing</p><h2 className="mt-3 text-3xl font-extrabold text-ink sm:text-4xl">One-time activation, per round</h2><p className="mt-3 max-w-2xl text-sm text-muted">Every user gets one free Starter activation. Prices below are illustrative and loaded from backend configuration.</p></div>
              <Link href="/pricing"><Button variant="outline">Compare all plans <ArrowRight className="h-4 w-4" /></Button></Link>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PLANS.map((plan) => (
                <Card key={plan.code} className={`p-5 ${plan.code === 'STARTER' ? 'ring-2 ring-brand-500' : ''}`}>
                  {plan.code === 'STARTER' && <span className="rounded-full bg-brand-50 px-2 py-1 text-[11px] font-bold text-brand-700">FREE entitlement available</span>}
                  <h3 className="mt-3 font-extrabold text-ink">{plan.name}</h3>
                  <p className="tabular mt-2 text-2xl font-extrabold text-ink">{plan.code === 'ENTERPRISE' ? 'Custom' : formatCurrency(plan.price, { decimals: false })}</p>
                  <p className="mt-1 text-xs text-muted">one-time per group round</p>
                  <p className="mt-4 text-sm font-semibold text-brand-700">Up to {plan.code === 'ENTERPRISE' ? 'custom' : plan.code === 'STARTER' ? '10' : plan.code === 'STANDARD' ? '20' : '50'} members</p>
                  <p className="mt-2 text-xs text-muted">{plan.description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading eyebrow="FAQ" title="Questions, answered" description="The essentials about running an Adashi group on the platform." />
          <div className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white">
            {FAQ_ITEMS.slice(0, 8).map((item) => <FaqRow key={item.q} question={item.q} answer={item.a} />)}
          </div>
          <div className="mt-6 text-center"><Link href="/faq" className="text-sm font-bold text-brand-600 hover:underline">See all frequently asked questions â†’</Link></div>
        </section>

        <section className="px-4 pb-16 sm:px-6 sm:pb-20">
          <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl bg-brand-600 px-6 py-12 text-center text-white sm:px-12">
            <Sparkles className="mx-auto h-8 w-8 text-gold-400" />
            <h2 className="mt-4 text-3xl font-extrabold sm:text-4xl">Start your first group free</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/80">Set up your group, invite your members and start keeping clear records today. Your first Starter activation is on us.</p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row"><Link href="/register"><Button size="lg" variant="gold">Create Your Free Group <ArrowRight className="h-4 w-4" /></Button></Link><Link href="/contact"><Button size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">Talk to our team</Button></Link></div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">{eyebrow}</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{title}</h2><p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">{description}</p></div>;
}

function DashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
      <div className="absolute -inset-4 rounded-[2rem] bg-brand-100/50 blur-2xl" />
      <Card className="relative overflow-hidden p-5 shadow-xl">
        <div className="flex items-center justify-between"><div><p className="text-xs text-muted">Good morning, Amina</p><p className="font-bold text-ink">Unity Community Adashi</p></div><span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">Organiser</span></div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Verified contributions</p><p className="tabular mt-1 text-lg font-extrabold text-ink">â‚¦350,000</p></div>
          <div className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Awaiting confirmation</p><p className="tabular mt-1 text-lg font-extrabold text-ink">â‚¦100,000</p></div>
        </div>
        <div className="mt-4 rounded-xl border border-line p-4"><div className="flex justify-between text-xs font-semibold text-muted"><span>Round 1 progress</span><span>Cycle 2 of 5</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-50"><div className="h-full w-2/5 rounded-full bg-brand-500" /></div><div className="mt-4 flex items-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4 text-brand-500" /><span className="font-semibold text-ink">Zainab Bello</span><span className="text-muted">â€” current beneficiary</span></div></div>
        <div className="mt-4 space-y-2">{[{ name: 'Amina Yusuf', status: 'Verified' }, { name: 'Chidi Okafor', status: 'Verified' }, { name: 'Fatima Adewale', status: 'Awaiting verification' }].map((item) => <div key={item.name} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2 text-xs"><span className="font-medium text-ink">{item.name}</span><span className={item.status === 'Verified' ? 'font-semibold text-brand-600' : 'font-semibold text-gold-500'}>{item.status}</span></div>)}</div>
      </Card>
    </div>
  );
}
