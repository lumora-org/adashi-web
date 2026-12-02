'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, Gift, ReceiptText } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, Field, Input, LoadingState, StatCard, useToast } from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/utils';
import { PLANS } from '@/lib/constants';
import type { Entitlement, Purchase } from '@/types';

export default function BillingPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [verifyId, setVerifyId] = useState<string | null>(null);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const entitlement = useQuery({ queryKey: ['entitlement'], queryFn: async () => (await api.get<Entitlement>('/entitlements/me')).data });
  const purchases = useQuery({ queryKey: ['purchases'], queryFn: async () => (await api.get<Purchase[]>('/billing/purchases')).data ?? [] });

  const verify = async (id: string) => {
    if (!reference.trim()) { push({ title: 'Enter a payment reference', variant: 'error' }); return; }
    setBusy(true);
    const response = await api.post(`/billing/purchases/${id}/verify`, { paymentReference: reference, paymentDate: new Date().toISOString() });
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to verify payment', description: response.message, variant: 'error' }); return; }
    setVerifyId(null); setReference('');
    push({ title: 'Payment reported for verification', description: 'Round activation updates after backend verification.', variant: 'success' });
    queryClient.invalidateQueries({ queryKey: ['purchases'] });
    queryClient.invalidateQueries({ queryKey: ['groups'] });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 animate-in">
      <div><h1 className="text-2xl font-extrabold tracking-tight text-ink">Billing & plans</h1><p className="mt-1 text-sm text-muted">One-time activation per round. Platform purchase revenue is kept separate from group contribution money.</p></div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Free Starter entitlement" value={entitlement.data?.status === 'AVAILABLE' ? 'Available' : 'Used'} icon={<Gift className="h-5 w-5" />} tone={entitlement.data?.status === 'AVAILABLE' ? 'success' : 'neutral'} />
        <StatCard label="Purchases" value={String(purchases.data?.length ?? 0)} icon={<CreditCard className="h-5 w-5" />} />
        <StatCard label="Verified spend" value={formatCurrency(purchases.data?.filter((item) => item.paymentStatus === 'SUCCESSFUL' || item.paymentStatus === 'PAID').reduce((sum, item) => sum + Number(item.amount), 0).toFixed(2) ?? '0', { compact: true })} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{PLANS.map((plan) => <Card key={plan.code} className="p-5"><p className="font-extrabold text-ink">{plan.name}</p><p className="tabular mt-1 text-xl font-extrabold text-ink">{plan.code === 'ENTERPRISE' ? 'Custom' : formatCurrency(plan.price, { decimals: false })}</p><p className="text-xs text-muted">up to {plan.memberLimit} members</p><p className="mt-2 text-xs text-muted">{plan.description}</p></Card>)}</div>

      <Card>
        <CardHeader title="Your purchases" subtitle="Report a manual payment reference. Activation follows backend verification." />
        {purchases.isLoading ? <LoadingState /> : purchases.data?.length ? (
          <div className="divide-y divide-line">{purchases.data.map((purchase) => (
            <div key={purchase.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-ink">{purchase.planName} — {purchase.purchaseType.replace('_', ' ')}</p><p className="text-xs text-muted">Reference: {purchase.paymentReference} · {formatDate(purchase.createdAt)}</p></div><div className="text-right"><p className="tabular font-extrabold text-ink">{formatCurrency(purchase.amount)}</p><Badge tone={purchase.paymentStatus === 'SUCCESSFUL' || purchase.paymentStatus === 'PAID' ? 'success' : purchase.paymentStatus === 'PENDING' ? 'warning' : 'neutral'}>{purchase.paymentStatus}</Badge></div></div>
              {purchase.paymentStatus === 'PENDING' && (
                verifyId === purchase.id ? <div className="mt-3 flex flex-wrap gap-2"><Field label="Payment reference"><Input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Bank transfer reference" /></Field><div className="self-end flex gap-2 pb-0.5"><Button variant="outline" onClick={() => setVerifyId(null)}>Cancel</Button><Button onClick={() => verify(purchase.id)} loading={busy}><ReceiptText className="h-4 w-4" />Submit reference</Button></div></div>
                : <Button size="sm" variant="outline" className="mt-3" onClick={() => setVerifyId(purchase.id)}>Report payment</Button>
              )}
            </div>
          ))}</div>
        ) : <EmptyState icon={<CreditCard className="h-6 w-6" />} title="No purchases yet" description="When you activate a paid round, purchases will appear here." />}
      </Card>
    </div>
  );
}
