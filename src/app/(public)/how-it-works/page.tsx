import Link from 'next/link';
import { ArrowRight, Banknote, Bell, CheckCircle2, FileCheck2, ReceiptText, Users } from 'lucide-react';
import { MarketingFooter, MarketingHeader, PageHero } from '@/components/layout/marketing';
import { Button, Card } from '@/components/ui';

export const metadata = { title: 'How it works' };

const steps = [
  { title: 'Create and configure your group', text: 'Choose Rotational or Target-Based, set the schedule or savings target, and pick how members will pay — to the organiser or directly to the beneficiary.', icon: Users },
  { title: 'Activate the round', text: 'Use your one free Starter activation or complete a one-time purchase for the round. The backend confirms eligibility before any round becomes active.', icon: FileCheck2 },
  { title: 'Invite members', text: 'Invite by email or phone, or share your group code. Members can belong to multiple groups and see different roles in each one.', icon: Bell },
  { title: 'Contribute and verify', text: 'Members pay outside Adashi and report the payment with a reference and optional evidence. The organiser reviews it and marks it verified or rejected with a reason.', icon: Banknote },
  { title: 'Payouts and confirmation', text: 'For rotational groups, each cycle has a beneficiary. For target groups, equal shares are calculated and approved. The organiser records a payout as sent; the beneficiary has 48 hours to confirm.', icon: ReceiptText },
  { title: 'History, completion and renewal', text: 'When all obligations are settled, the round completes and becomes read-only. The group stays in place and a new round can begin with a new purchase.', icon: CheckCircle2 },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-canvas"><MarketingHeader />
      <main>
        <PageHero eyebrow="How it works" title="From setup to a settled round" description="Every step is recorded so members and organisers can always see the same truth." />
        <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
          <div className="relative space-y-4 pl-8 sm:pl-12">
            <div className="absolute bottom-6 left-3 top-4 w-px bg-line sm:left-5" />
            {steps.map((step, index) => (
              <Card key={step.title} className="relative p-5 sm:p-6">
                <span className="absolute -left-[2.15rem] top-5 grid h-8 w-8 place-items-center rounded-full bg-brand-500 text-xs font-bold text-white sm:-left-[3.15rem]">{index + 1}</span>
                <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><step.icon className="h-5 w-5" /></span><div><h2 className="font-bold text-ink">{step.title}</h2><p className="mt-1.5 text-sm leading-relaxed text-muted">{step.text}</p></div></div>
              </Card>
            ))}
          </div>
          <div className="mt-10 rounded-2xl bg-navy-900 p-6 text-white"><h2 className="text-lg font-bold">Ready to set up your group?</h2><p className="mt-2 text-sm text-white/70">Your first Starter activation is free for up to 10 members.</p><Link href="/register" className="mt-5 inline-block"><Button variant="gold">Create your free group <ArrowRight className="h-4 w-4" /></Button></Link></div>
        </section>
      </main><MarketingFooter />
    </div>
  );
}
