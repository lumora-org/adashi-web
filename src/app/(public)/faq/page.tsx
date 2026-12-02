import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { MarketingFooter, MarketingHeader, PageHero } from '@/components/layout/marketing';
import { Button } from '@/components/ui';
import { FAQ_ITEMS } from '@/lib/constants';
import { FaqRow } from '@/components/features/faq-row';

export const metadata = { title: 'Frequently asked questions' };

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-canvas"><MarketingHeader />
      <main>
        <PageHero eyebrow="FAQ" title="Frequently asked questions" description="Everything you need to know about groups, contributions, payouts and staying in control of your records." />
        <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <div className="divide-y divide-line rounded-2xl border border-line bg-white px-5">{FAQ_ITEMS.map((item) => <FaqRow key={item.q} question={item.q} answer={item.a} />)}</div>
          <div className="mt-10 rounded-2xl bg-brand-50 p-6 text-center"><h2 className="font-bold text-ink">Still have a question?</h2><p className="mt-1.5 text-sm text-muted">Our team can help you set up your group and understand the rules.</p><Link href="/contact" className="mt-4 inline-block"><Button>Contact us <ArrowRight className="h-4 w-4" /></Button></Link></div>
        </section>
      </main><MarketingFooter />
    </div>
  );
}
