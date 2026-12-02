import Link from 'next/link';
import { ArrowRight, BarChart3, Bell, CalendarClock, CreditCard, FileText, LockKeyhole, Users } from 'lucide-react';
import { MarketingFooter, MarketingHeader, PageHero } from '@/components/layout/marketing';
import { Button, Card } from '@/components/ui';

export const metadata = { title: 'Features' };

const features = [
  { icon: Users, title: 'Multiple groups, one account', text: 'Organise your own groups and join others. Your role — and therefore your permissions — is decided per group.' },
  { icon: CalendarClock, title: 'Rotational cycles', text: 'Daily, weekly, two-weekly, three-weekly and monthly schedules with generated cycles and a visible beneficiary order.' },
  { icon: BarChart3, title: 'Target-based progress', text: 'Track verified savings against a shared target, then review an equal-distribution calculation before approval.' },
  { icon: CreditCard, title: 'Payment reporting', text: 'Members report transfers with references and evidence. Only organisers can verify; reported money is never treated as verified.' },
  { icon: FileText, title: 'Receipts and disputes', text: 'A receipt is created when a payout is marked sent. Beneficiaries can confirm receipt or raise a dispute with a reason.' },
  { icon: Bell, title: 'Notifications', text: 'In-app alerts for invitations, due contributions, verification decisions, payouts, deadlines and withdrawals.' },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-canvas"><MarketingHeader />
      <main><PageHero eyebrow="Features" title="Practical tools for real contribution groups" description="No wallet, no custody, no guesswork — just clear records and well-defined actions for everyone involved." />
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{features.map((item) => <Card key={item.title} className="p-6"><item.icon className="h-6 w-6 text-brand-500" /><h2 className="mt-4 font-bold text-ink">{item.title}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{item.text}</p></Card>)}</div>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <Card className="p-6"><LockKeyhole className="h-6 w-6 text-brand-500" /><h2 className="mt-4 text-lg font-bold text-ink">Clear access boundaries</h2><p className="mt-2 text-sm text-muted">Members see their own records. Organisers manage their groups. Platform administrators work through separate, permission-based tools and cannot silently change your group’s financial history.</p></Card>
            <Card className="p-6"><CreditCard className="h-6 w-6 text-brand-500" /><h2 className="mt-4 text-lg font-bold text-ink">One-time activation per round</h2><p className="mt-2 text-sm text-muted">A completed round can be followed by a new one under the same group, with its own plan, configuration and independent financial records.</p></Card>
          </div>
          <div className="mt-10 text-center"><Link href="/pricing"><Button>See plans and pricing <ArrowRight className="h-4 w-4" /></Button></Link></div>
        </section>
      </main><MarketingFooter />
    </div>
  );
}
