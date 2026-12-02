'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock3, Plus, Send } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, Dialog, EmptyState, Field, Input, LoadingState, PayoutStatusBadge, Select, StatCard, Textarea, Tabs, useToast } from '@/components/ui';
import { markSentSchema, confirmOnBehalfSchema } from '@/lib/validations';
import { formatCountdown, formatCurrency, formatDateTime, isConfirmed } from '@/lib/utils';
import type { Group, GroupRound, Payout } from '@/types';

type SentValues = z.infer<typeof markSentSchema>;
type OnBehalfValues = z.infer<typeof confirmOnBehalfSchema>;

export default function PayoutsPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [tab, setTab] = useState('ALL');
  const [sentFor, setSentFor] = useState<Payout | null>(null);
  const [onBehalfFor, setOnBehalfFor] = useState<Payout | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [beneficiary, setBeneficiary] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const group = useQuery({ queryKey: ['group', groupId], queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data });
  const roundId = group.data?.activeRoundId;
  const round = useQuery({ queryKey: ['round', roundId], queryFn: async () => (await api.get<GroupRound>(`/rounds/${roundId}`)).data, enabled: Boolean(roundId), retry: false });
  const payouts = useQuery({ queryKey: ['payouts', groupId], queryFn: async () => (await api.get<Payout[]>(`/payouts?groupRoundId=${roundId}&limit=100`)).data ?? [], enabled: Boolean(roundId) });

  const sent = useForm<SentValues>({ resolver: zodResolver(markSentSchema), defaultValues: { amount: '', paymentMethod: 'BANK_TRANSFER', paymentReference: '', paymentDate: new Date().toISOString().slice(0, 10), note: '' } });
  const onBehalf = useForm<OnBehalfValues>({ resolver: zodResolver(confirmOnBehalfSchema), defaultValues: { reason: '', evidenceReference: '' } });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['payouts'] });
    queryClient.invalidateQueries({ queryKey: ['group-summary'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['receipts'] });
  };

  const openSent = (payout: Payout) => {
    sent.reset({ amount: payout.amount, paymentMethod: 'BANK_TRANSFER', paymentReference: '', paymentDate: new Date().toISOString().slice(0, 10), note: '' });
    setSentFor(payout);
  };

  const submitSent = async (values: SentValues) => {
    if (!sentFor) return;
    setBusy(true);
    const response = await api.post(`/payouts/${sentFor.id}/mark-sent`, { ...values, paymentDate: new Date(values.paymentDate).toISOString() });
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to mark payout as sent', description: response.message, variant: 'error' }); return; }
    setSentFor(null);
    push({ title: 'Payout marked as sent', description: 'The beneficiary has been notified and a receipt is being generated.', variant: 'success' });
    invalidate();
  };

  const submitOnBehalf = async (values: OnBehalfValues) => {
    if (!onBehalfFor) return;
    setBusy(true);
    const response = await api.post(`/payouts/${onBehalfFor.id}/confirm-on-behalf`, values);
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to record confirmation', description: response.message, variant: 'error' }); return; }
    setOnBehalfFor(null);
    onBehalf.reset();
    push({ title: 'Confirmation recorded on behalf of member', description: 'This is an organiser confirmation, not a member confirmation.', variant: 'success' });
    invalidate();
  };

  const approve = async (payout: Payout) => {
    const response = await api.post(`/payouts/${payout.id}/approve`);
    if (!response.success) { push({ title: 'Unable to approve', description: response.message, variant: 'error' }); return; }
    push({ title: 'Payout approved', variant: 'success' });
    invalidate();
  };

  const createPayout = async () => {
    if (!beneficiary || !amount || !roundId) return;
    setBusy(true);
    const response = await api.post('/payouts', { groupRoundId: roundId, beneficiaryRoundMemberId: beneficiary, amount });
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to create payout', description: response.message, variant: 'error' }); return; }
    setCreateOpen(false);
    push({ title: 'Payout created', description: 'Approve it before marking it as sent.', variant: 'success' });
    invalidate();
  };

  const list = payouts.data?.filter((item) => tab === 'ALL' || item.status === tab) ?? [];
  const total = payouts.data?.reduce((sum, item) => sum + Number(item.amount), 0) ?? 0;
  const confirmed = payouts.data?.filter((item) => isConfirmed(item.status)).reduce((sum, item) => sum + Number(item.amount), 0) ?? 0;
  if (group.isLoading) return <LoadingState />;

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-xl font-extrabold text-ink">Payouts</h2><p className="mt-1 text-sm text-muted">Approve, record and track beneficiary payouts for this round.</p></div>
        {group.data?.myRole === 'ORGANISER' && <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />Create payout</Button>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total obligations" value={formatCurrency(total.toFixed(2), { compact: true })} icon={<Send className="h-5 w-5" />} />
        <StatCard label="Confirmed" value={formatCurrency(confirmed.toFixed(2), { compact: true })} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
        <StatCard label="Awaiting confirmation" value={String(payouts.data?.filter((item) => item.status === 'SENT').length ?? 0)} icon={<Clock3 className="h-5 w-5" />} tone="warning" />
        <StatCard label="Disputed" value={String(payouts.data?.filter((item) => item.status === 'DISPUTED').length ?? 0)} icon={<AlertTriangle className="h-5 w-5" />} tone="danger" />
      </div>

      <Card>
        <Tabs tabs={[{ id: 'ALL', label: 'All' }, { id: 'PENDING', label: 'Pending' }, { id: 'APPROVED', label: 'Approved' }, { id: 'SENT', label: 'Sent' }, { id: 'CONFIRMED_BY_MEMBER', label: 'Confirmed by member' }, { id: 'CONFIRMED_BY_ORGANISER', label: 'Confirmed by organiser' }, { id: 'DISPUTED', label: 'Disputed' }]} active={tab} onChange={setTab} />
        {payouts.isLoading ? <LoadingState /> : list.length ? (
          <div className="grid gap-3 p-5 md:grid-cols-2">{list.map((payout) => (
            <Card key={payout.id} className={payout.status === 'DISPUTED' ? 'border-danger/40 bg-red-50/40' : 'bg-canvas/60'}>
              <CardBody className="space-y-3">
                <div className="flex items-start justify-between gap-2"><div><p className="font-bold text-ink">{payout.beneficiaryName}</p><p className="text-xs text-muted">{formatDateTime(payout.sentAt ?? payout.createdAt)}</p></div><PayoutStatusBadge status={payout.status} /></div>
                <p className="tabular text-xl font-extrabold text-ink">{formatCurrency(payout.amount)}</p>
                {payout.paymentReference && <p className="text-xs text-muted">Reference: {payout.paymentReference}</p>}
                {payout.status === 'SENT' && <PayoutDeadline payoutId={payout.id} deadline={payout.confirmationDeadline} />}
                {payout.status === 'CONFIRMED_BY_ORGANISER' && <p className="rounded-lg bg-blue-50 p-2.5 text-xs text-info">Recorded by organiser: {payout.organiserConfirmationReason ?? 'No reason recorded'}</p>}
                {payout.status === 'DISPUTED' && <p className="rounded-lg bg-red-50 p-2.5 text-xs text-danger">Dispute: {payout.disputeReason ?? 'Reason not recorded'} — progression is paused.</p>}
                <div className="flex flex-wrap gap-2">
                  {group.data?.myRole === 'ORGANISER' && payout.status === 'PENDING' && <Button size="sm" onClick={() => approve(payout)}>Approve payout</Button>}
                  {group.data?.myRole === 'ORGANISER' && (payout.status === 'APPROVED' || payout.status === 'PENDING') && <Button size="sm" onClick={() => openSent(payout)}>Mark as sent</Button>}
                  {group.data?.myRole === 'ORGANISER' && <OrganiserOverrideButton payout={payout} onConfirm={() => setOnBehalfFor(payout)} />}
                </div>
              </CardBody>
            </Card>
          ))}</div>
        ) : <EmptyState title="No payouts recorded" description="Payouts for this round will appear here." />}
      </Card>

      <Dialog open={Boolean(sentFor)} onClose={() => setSentFor(null)} title="Confirm payout" description={sentFor ? `You are recording a payout of ${formatCurrency(sentFor.amount)} to ${sentFor.beneficiaryName}.` : ''} size="sm">
        <form onSubmit={sent.handleSubmit(submitSent)} className="space-y-4">
          <div className="rounded-xl bg-canvas p-3 text-sm"><div className="flex justify-between"><span className="text-muted">Beneficiary</span><span className="font-bold text-ink">{sentFor?.beneficiaryName}</span></div><div className="mt-1 flex justify-between"><span className="text-muted">Amount</span><span className="tabular font-bold text-ink">{formatCurrency(sentFor?.amount ?? '0')}</span></div></div>
          <Field label="Amount sent (₦)" error={sent.formState.errors.amount?.message} required><Input inputMode="decimal" {...sent.register('amount')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Transfer reference" error={sent.formState.errors.paymentReference?.message} required><Input placeholder="BANKREF123456" {...sent.register('paymentReference')} /></Field><Field label="Transfer date" required><Input type="date" {...sent.register('paymentDate')} /></Field></div>
          <Field label="Payment method"><Select {...sent.register('paymentMethod')}><option value="BANK_TRANSFER">Bank transfer</option><option value="CASH">Cash</option><option value="OTHER">Other</option></Select></Field>
          <Field label="Note" hint="Optional"><Textarea rows={2} {...sent.register('note')} /></Field>
          <p className="text-xs text-muted">A receipt is created when you confirm. “Sent” records your action — it is not independent proof of bank settlement.</p>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setSentFor(null)}>Cancel</Button><Button type="submit" loading={busy}>Confirm payout sent</Button></div>
        </form>
      </Dialog>

      <Dialog open={Boolean(onBehalfFor)} onClose={() => setOnBehalfFor(null)} title="Confirm on behalf of member" description="This records an organiser confirmation. It does not represent confirmation by the member." size="sm"
        footer={<><Button variant="outline" onClick={() => setOnBehalfFor(null)}>Cancel</Button><Button loading={busy} onClick={onBehalf.handleSubmit(submitOnBehalf)}>Record confirmation</Button></>}>
        <form onSubmit={onBehalf.handleSubmit(submitOnBehalf)} className="space-y-4">
          <Field label="Reason" error={onBehalf.formState.errors.reason?.message} required><Textarea rows={3} placeholder="Member has not responded after the 48-hour confirmation period" {...onBehalf.register('reason')} /></Field>
          <Field label="Evidence / reference" hint="Optional"><Input placeholder="BANKREF123456" {...onBehalf.register('evidenceReference')} /></Field>
          <p className="rounded-xl bg-gold-100 p-3 text-xs text-[#7a5207]">The beneficiary can still dispute this confirmation. The original payout history is preserved.</p>
        </form>
      </Dialog>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create a payout" description="Select a participating member and the amount to pay." size="sm"
        footer={<><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button loading={busy} onClick={createPayout}>Create payout</Button></>}>
        <div className="space-y-4">
          <Field label="Beneficiary" required><Select value={beneficiary} onChange={(event) => setBeneficiary(event.target.value)}><option value="">Select a member</option>{round.data?.members.map((member) => <option key={member.id} value={member.id}>{member.name} — position {member.payoutPosition}</option>)}</Select></Field>
          <Field label="Amount (₦)" required><Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={round.data?.contributionAmount ?? '0.00'} /></Field>
        </div>
      </Dialog>
    </div>
  );
}

function PayoutDeadline({ payoutId, deadline }: { payoutId: string; deadline?: string }) {
  const status = useQuery({ queryKey: ['payout-status', payoutId], queryFn: async () => (await api.get<{ hoursRemaining: number; canOrganiserOverride: boolean }>(`/payouts/${payoutId}/confirmation-status`)).data, staleTime: 30_000 });
  return <div className="rounded-lg bg-gold-100 p-2.5 text-xs text-[#7a5207]"><Clock3 className="mr-1 inline h-3.5 w-3.5" />{formatCountdown(deadline ?? null)}{status.data ? ` · ${status.data.hoursRemaining}h reported by server` : ''}</div>;
}

function OrganiserOverrideButton({ payout, onConfirm }: { payout: Payout; onConfirm: () => void }) {
  const status = useQuery({
    queryKey: ['payout-status', payout.id],
    queryFn: async () => (await api.get<{ canOrganiserOverride: boolean; hoursRemaining: number }>(`/payouts/${payout.id}/confirmation-status`)).data,
    enabled: payout.status === 'SENT',
    staleTime: 30_000,
  });
  if (payout.status !== 'SENT' || !status.data?.canOrganiserOverride) return null;
  return <Button size="sm" variant="secondary" onClick={onConfirm}>Confirm on behalf</Button>;
}
