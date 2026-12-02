'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Card, CardBody, EmptyState, LoadingState, PayoutStatusBadge, Tabs } from '@/components/ui';
import { useState } from 'react';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { Payout } from '@/types';

export default function PayoutsPage() {
  const [tab, setTab] = useState('ALL');
  const payouts = useQuery({ queryKey: ['payouts', 'me'], queryFn: async () => (await api.get<Payout[]>('/payouts?limit=100')).data ?? [] });
  const filtered = payouts.data?.filter((item) => tab === 'ALL' || item.status === tab) ?? [];
  return (
    <div className="mx-auto max-w-5xl space-y-5 animate-in">
      <div><h1 className="text-2xl font-extrabold tracking-tight text-ink">Payouts</h1><p className="mt-1 text-sm text-muted">Payouts where you are the beneficiary or an organiser. Confirm received payouts promptly.</p></div>
      <Card>
        <Tabs tabs={[{ id: 'ALL', label: 'All' }, { id: 'SENT', label: 'Awaiting confirmation' }, { id: 'CONFIRMED_BY_MEMBER', label: 'Confirmed' }, { id: 'DISPUTED', label: 'Disputed' }]} active={tab} onChange={setTab} />
        {payouts.isLoading ? <LoadingState /> : filtered.length ? (
          <div className="grid gap-3 p-5 md:grid-cols-2">{filtered.map((payout) => (
            <Link key={payout.id} href={`/payouts/${payout.id}`}><Card className="h-full bg-canvas/60 transition hover:border-brand-500"><CardBody><div className="flex items-start justify-between gap-2"><div><p className="font-bold text-ink">{payout.beneficiaryName}</p><p className="text-xs text-muted">{formatDateTime(payout.sentAt ?? payout.createdAt)}</p></div><PayoutStatusBadge status={payout.status} /></div><p className="tabular mt-3 text-xl font-extrabold text-ink">{formatCurrency(payout.amount)}</p>{payout.status === 'SENT' && <p className="mt-2 text-xs font-medium text-gold-500">Confirmation required</p>}</CardBody></Card></Link>
          ))}</div>
        ) : <EmptyState icon={<CreditCard className="h-6 w-6" />} title="No payouts found" description="Payouts you need to confirm or track will appear here." />}
      </Card>
    </div>
  );
}
