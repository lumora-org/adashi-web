import { MarketingFooter, MarketingHeader, PageHero } from '@/components/layout/marketing';
import { Card } from '@/components/ui';

export const metadata = { title: 'Terms and conditions' };

const sections = [
  { title: 'Using Adashi', text: 'Adashi provides records and workflow tools for group contribution and savings arrangements. You agree to provide accurate information and to use the platform lawfully.' },
  { title: 'Your role in a group', text: 'Organisers configure groups, invite members, verify reported payments and manage payouts. Members report their own payments, confirm their own receipts and may dispute a payout. Your role is specific to each group.' },
  { title: 'No custody of funds', text: 'The platform does not hold member contributions, operate an internal wallet, or independently verify bank settlement. Payments are made outside Adashi according to your group’s collection method.' },
  { title: 'Reported versus verified', text: 'Reporting a payment does not verify it. Verification is an organiser action recorded with an actor and timestamp. Uploaded evidence alone never changes a contribution to verified.' },
  { title: 'Payout confirmation', text: 'A beneficiary has 48 hours from the time a payout is marked sent to confirm receipt. After that period an organiser may record confirmation on the member’s behalf with a reason, clearly labelled as an organiser confirmation. The member may still dispute it.' },
  { title: 'Activation and plans', text: 'Each registered user receives one free Starter activation for up to 10 members. Further rounds require a one-time purchase. Upgrades charge only the applicable price difference and do not reset group history.' },
  { title: 'Records and history', text: 'Financial records are preserved. Corrections are made through documented reversal, adjustment or dispute records rather than by deleting or silently rewriting history.' },
  { title: 'Availability', text: 'The service may be updated or temporarily unavailable. Offline mode never submits or confirms financial actions; those require a successful backend response.' },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-canvas"><MarketingHeader />
      <main><PageHero eyebrow="Legal" title="Terms and conditions" description="The rules that govern use of the Adashi platform." />
        <section className="mx-auto max-w-3xl space-y-4 px-4 py-14 sm:px-6">{sections.map((section, index) => <Card key={section.title} className="p-5"><h2 className="font-bold text-ink">{index + 1}. {section.title}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{section.text}</p></Card>)}</section>
      </main><MarketingFooter />
    </div>
  );
}
