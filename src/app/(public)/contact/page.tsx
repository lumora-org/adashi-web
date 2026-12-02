'use client';

import { useState } from 'react';
import { CheckCircle2, Mail, MessageCircle, Phone } from 'lucide-react';
import { MarketingFooter, MarketingHeader, PageHero } from '@/components/layout/marketing';
import { Button, Card, Field, Input, Textarea, useToast } from '@/components/ui';
import { z } from 'zod';

const schema = z.object({ name: z.string().min(2), email: z.string().email(), subject: z.string().min(3), message: z.string().min(10) });

export default function ContactPage() {
  const { push } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [error, setError] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setError(Object.fromEntries(parsed.error.issues.map((issue) => [issue.path[0] as string, issue.message])));
      return;
    }
    setError({});
    setSent(true);
    push({ title: 'Message received', description: 'Our support team will get back to you shortly.', variant: 'success' });
  };

  return (
    <div className="min-h-screen bg-canvas"><MarketingHeader />
      <main>
        <PageHero eyebrow="Contact" title="We're here to help" description="Ask about setup, group rules, verification, payouts or platform administration." />
        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 lg:grid-cols-3">
          <div className="space-y-4">
            {[{ icon: Mail, title: 'Email', value: 'support@adashi.com' }, { icon: Phone, title: 'Phone', value: '+234 800 000 0000' }, { icon: MessageCircle, title: 'Hours', value: 'Monâ€“Fri, 9amâ€“5pm WAT' }].map((item) => <Card key={item.title} className="flex items-start gap-3 p-5"><item.icon className="h-5 w-5 text-brand-500" /><div><p className="text-sm font-bold text-ink">{item.title}</p><p className="mt-1 text-sm text-muted">{item.value}</p></div></Card>)}
          </div>
          <Card className="p-6 lg:col-span-2">
            {sent ? <div className="py-10 text-center"><CheckCircle2 className="mx-auto h-10 w-10 text-brand-500" /><h2 className="mt-4 text-lg font-bold text-ink">Thanks for reaching out</h2><p className="mt-2 text-sm text-muted">Your message has been recorded. We’ll respond using the email you provided.</p><Button className="mt-5" variant="outline" onClick={() => { setSent(false); setForm({ name: '', email: '', subject: '', message: '' }); }}>Send another message</Button></div> : (
              <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" error={error.name} required><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Amina Yusuf" /></Field>
                  <Field label="Email address" error={error.email} required><Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></Field>
                </div>
                <Field label="Subject" error={error.subject} required><Input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder="Question about my group" /></Field>
                <Field label="Message" error={error.message} required><Textarea rows={6} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="Tell us how we can helpâ€¦" /></Field>
                <Button type="submit">Send message</Button>
              </form>
            )}
          </Card>
        </section>
      </main><MarketingFooter />
    </div>
  );
}
