'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, Send, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, Field, Input, LoadingState, StatCard, Textarea, useToast } from '@/components/ui';
import { withdrawalSchema } from '@/lib/validations';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Group, Refund, WithdrawalRequest } from '@/types';

type WithdrawValues = z.infer<typeof withdrawalSchema>;

export default function WithdrawalPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [approveFor, setApproveFor] = useState<WithdrawalRequest | null>(null);
  const [rejectFor, setRejectFor] = useState<WithdrawalRequest | null>(null);
  const [reason, setReason] = useState('');
  const [approvedAmount, setApprovedAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const group = useQuery({ queryKey: ['group', groupId], queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data });
  const roundId = group.data?.activeRoundId;
  const requests = useQuery({ queryKey: ['withdrawals', groupId], queryFn: async () => (await api.get<WithdrawalRequest[]>(`/withdrawals?groupRoundId=${roundId ?? ''}`)).data ?? [], enabled: Boolean(roundId) });
  const refunds = useQuery({ queryKey: ['refunds'], queryFn: async () => (await api.get<Refund[]>('/refunds')).data ?? [] });
  const form = useForm<WithdrawValues>({ resolver: zodResolver(withdrawalSchema), defaultValues: { reason: '', note: '' } });
  const isOrganiser = group.data?.myRole === 'ORGANISER';

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['withdrawals'] });
    queryClient.invalidateQueries({ queryKey: ['refunds'] });
    queryClient.invalidateQueries({ queryKey: ['group-summary'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const submit = async (values: WithdrawValues) => {
    setBusy(true);
    const response = await api.post('/withdrawals', { groupRoundId: roundId, reason: values.reason, note: values.note });
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to submit request', description: response.message, variant: 'error' }); return; }
    form.reset();
    push({ title: 'Withdrawal request submitted successfully', description: 'The organiser will review your settlement.', variant: 'success' });
    invalidate();
  };

  const decide = async (target: WithdrawalRequest, decision: 'approve' | 'reject') => {
    setBusy(true);
    const response = decision === 'approve'
      ? await api.post(`/withdrawals/${target.id}/approve`, { approvedRefundAmount: approvedAmount || target.proposedRefundAmount, reason })
      : await api.post(`/withdrawals/${target.id}/reject`, { reason });
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to update request', description: response.message, variant: 'error' }); return; }
    setApproveFor(null); setRejectFor(null); setReason('');
    push({ title: decision === 'approve' ? 'Withdrawal approved' : 'Withdrawal rejected', variant: 'success' });
    invalidate();
  };

  const recordRefund = async (target: WithdrawalRequest) => {
    setBusy(true);
    const fallbackRef = `REFUND-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`;
    const response = await api.post(`/refunds/${target.id}/record-sent`, { paymentMethod: 'BANK_TRANSFER', paymentReference: reason || fallbackRef });
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to record refund', description: response.message, variant: 'error' }); return; }
    setApproveFor(null); setReason('');
    push({ title: 'Refund recorded as sent', variant: 'success' });
    invalidate();
  };

  const confirmRefund = async (refund: Refund) => {
    const response = await api.post(`/refunds/${refund.id}/confirm-received`);
    if (!response.success) { push({ title: 'Unable to confirm refund', description: response.message, variant: 'error' }); return; }
    push({ title: 'Refund confirmation recorded', variant: 'success' });
    invalidate();
  };

  if (group.isLoading) return <LoadingState />;
  const pending = requests.data?.filter((item) => item.status === 'PENDING').length ?? 0;

  return (
    <div className="space-y-5 animate-in">
      <div><h2 className="text-xl font-extrabold text-ink">{isOrganiser ? 'Withdrawal requests' : 'Request a withdrawal'}</h2><p className="mt-1 text-sm text-muted">{isOrganiser ? 'Review settlement calculations before approving or rejecting a request.' : 'Request to leave the round. Your settlement is calculated from verified contributions, any payouts already received and outstanding obligations.'}</p></div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Pending review" value={String(pending)} icon={<FileText className="h-5 w-5" />} tone="warning" />
        <StatCard label="Verified contributions" value={formatCurrency(requests.data?.reduce((sum, item) => sum + Number(item.calculatedContributionTotal), 0).toFixed(2) ?? '0', { compact: true })} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
        <StatCard label="Refund obligations" value={formatCurrency(requests.data?.filter((item) => item.status === 'APPROVED' || item.status === 'SETTLEMENT_PENDING').reduce((sum, item) => sum + Number(item.approvedRefundAmount ?? item.proposedRefundAmount), 0).toFixed(2) ?? '0', { compact: true })} icon={<ShieldAlert className="h-5 w-5" />} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {!isOrganiser && (
          <Card className="lg:col-span-1"><CardHeader title="Submit a request" subtitle="A reason is required." /><CardBody>
            <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
              <Field label="Why are you withdrawing?" error={form.formState.errors.reason?.message} required><Textarea rows={3} placeholder="I can no longer continue with the monthly schedule" {...form.register('reason')} /></Field>
              <Field label="Additional explanation" hint="Optional"><Textarea rows={2} {...form.register('note')} /></Field>
              <p className="rounded-xl bg-canvas p-3 text-xs text-muted">If you have already received a rotational payout, your settlement accounts for the amount received. You are not automatically refunded every contribution.</p>
              <Button type="submit" fullWidth loading={busy}>Submit withdrawal request</Button>
            </form>
          </CardBody></Card>
        )}

        <Card className={isOrganiser ? 'lg:col-span-3' : 'lg:col-span-2'}>
          <CardHeader title={isOrganiser ? 'Requests for this round' : 'Your requests'} />
          {requests.isLoading ? <LoadingState /> : requests.data?.length ? (
            <div className="divide-y divide-line">
              {requests.data.map((request) => (
                <div key={request.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold text-ink">{request.memberName}</p><p className="mt-1 text-xs text-muted">{request.reason}</p></div><Badge tone={request.status === 'APPROVED' || request.status === 'SETTLED' ? 'success' : request.status === 'REJECTED' ? 'danger' : 'warning'}>{request.status.replace(/_/g, ' ')}</Badge></div>
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
                    <div className="rounded-lg bg-canvas p-2"><p className="text-muted">Verified contributed</p><p className="tabular font-bold text-ink">{formatCurrency(request.calculatedContributionTotal)}</p></div>
                    <div className="rounded-lg bg-canvas p-2"><p className="text-muted">Already received</p><p className="tabular font-bold text-ink">{formatCurrency(request.amountAlreadyReceived)}</p></div>
                    <div className="rounded-lg bg-canvas p-2"><p className="text-muted">Proposed refund</p><p className="tabular font-bold text-brand-700">{formatCurrency(request.approvedRefundAmount ?? request.proposedRefundAmount)}</p></div>
                  </div>
                  <p className="mt-2 text-xs text-muted">Submitted {formatDate(request.createdAt)}</p>
                  {isOrganiser && request.status === 'PENDING' && <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" onClick={() => { setRejectFor(request); setReason(''); }}>Reject</Button><Button size="sm" onClick={() => { setApproveFor(request); setApprovedAmount(request.proposedRefundAmount); setReason(''); }}>Approve</Button></div>}
                  {isOrganiser && request.status === 'APPROVED' && <div className="mt-3 flex flex-wrap gap-2"><Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Refund transfer reference" className="max-w-xs" /><Button size="sm" onClick={() => recordRefund(request)} loading={busy}><Send className="h-4 w-4" />Record refund sent</Button></div>}
                </div>
              ))}
            </div>
          ) : <EmptyState title="No withdrawal requests" description={isOrganiser ? 'Requests from members will appear here.' : 'You have not submitted a withdrawal request.'} />}
        </Card>
      </div>

      {!isOrganiser && refunds.data?.length ? <Card><CardHeader title="Your refunds" /><CardBody className="space-y-2">{refunds.data.map((refund) => <div key={refund.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-3"><div><p className="tabular font-bold text-ink">{formatCurrency(refund.amount)}</p><p className="text-xs text-muted">{refund.status} · {refund.transactionReference ?? 'No reference'}</p></div>{refund.status === 'SENT' && <Button size="sm" variant="outline" onClick={() => confirmRefund(refund)}>Confirm received</Button>}</div>)}</CardBody></Card> : null}

      {approveFor && <Card className="border-brand-500/40 p-5"><h3 className="font-bold text-ink">Approve withdrawal for {approveFor.memberName}</h3><div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Approved refund amount (₦)"><Input value={approvedAmount} onChange={(event) => setApprovedAmount(event.target.value)} inputMode="decimal" /></Field><Field label="Reason"><Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Settlement reviewed" /></Field></div><div className="mt-4 flex gap-2"><Button variant="outline" onClick={() => setApproveFor(null)}>Cancel</Button><Button onClick={() => decide(approveFor, 'approve')} loading={busy}>Approve request</Button></div></Card>}
      {rejectFor && <Card className="border-danger/40 p-5"><h3 className="font-bold text-ink">Reject withdrawal for {rejectFor.memberName}</h3><Field label="Reason" className="mt-3"><Textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Request requires further clarification" /></Field><div className="mt-4 flex gap-2"><Button variant="outline" onClick={() => setRejectFor(null)}>Cancel</Button><Button variant="danger" onClick={() => decide(rejectFor, 'reject')} loading={busy}>Reject request</Button></div></Card>}
    </div>
  );
}
