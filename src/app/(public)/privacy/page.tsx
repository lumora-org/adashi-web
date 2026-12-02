import { MarketingFooter, MarketingHeader, PageHero } from '@/components/layout/marketing';
import { Card } from '@/components/ui';

export const metadata = { title: 'Privacy policy' };

const sections = [
  { title: 'Information we collect', text: 'We collect the details needed to run your account and groups: your name, email address, phone number, group settings, membership records, reported payment details and supporting evidence you choose to upload.' },
  { title: 'How we use information', text: 'To provide group management, show contribution and payout records, send notifications, verify reported payments, investigate disputes and meet legal or operational obligations.' },
  { title: 'Who can see your information', text: 'Group members see their own records. Organisers see authorised information for their groups. Platform staff access personal information only where a valid support or operational reason exists and permissions allow it.' },
  { title: 'Payment information', text: 'Adashi does not hold or custody group contribution funds. Contributions are paid outside the platform using your group’s collection method. Platform round purchases are recorded separately from group money.' },
  { title: 'Evidence and receipts', text: 'Uploaded evidence is stored privately and access is checked before download. Payout receipts are available to the organiser and the beneficiary only.' },
  { title: 'Retention', text: 'Financial records are preserved for accountability and legal reasons. Account closure does not erase transaction history that must be retained.' },
  { title: 'Your choices', text: 'You can update your profile, manage notification preferences and request lawful correction of personal information. Contact support for account or data requests.' },
  { title: 'Contact', text: 'Questions about this policy can be sent to support@adashi.com. Nigerian data protection obligations, including the Nigeria Data Protection Act, should be reviewed before launch.' },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-canvas"><MarketingHeader />
      <main><PageHero eyebrow="Legal" title="Privacy policy" description="A plain-language overview of how Adashi handles personal information." />
        <section className="mx-auto max-w-3xl space-y-4 px-4 py-14 sm:px-6">{sections.map((section, index) => <Card key={section.title} className="p-5"><h2 className="font-bold text-ink">{index + 1}. {section.title}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{section.text}</p></Card>)}</section>
      </main><MarketingFooter />
    </div>
  );
}
