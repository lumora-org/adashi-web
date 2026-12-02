'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, CheckCircle2, Download, FileText, ReceiptText, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, Dialog, EmptyState, Field, Input, LoadingState, PayoutStatusBadge, Textarea, useToast } from '@/components/ui';
import { confirmPayoutSchema, disputeSchema } from '@/lib/validations';
import { formatCountdown, formatCurrency, formatDateTime, isConfirmed } from '@/lib/utils';
import type { Group, GroupRound, Payout } from '@/types';

type ConfirmValues = z.infer<typeof confirmPayoutSchema>;
type DisputeValues = z.infer<typeof disputeSchema>;

export default function PayoutDetailPage() {
  const { payoutId } = useParams<{ payoutId: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const payout = useQuery({ queryKey: ['payout', payoutId], queryFn: async () => (await api.get<Payout>(`/payouts/${payoutId}`)).data });
  const group = useQuery({ queryKey: ['group', payout.data?.groupId], queryFn: async () => (await api.get<Group>(`/groups/${payout.data?.groupId}`)).data, enabled: Boolean(payout.data?.groupId) });
  const round = useQuery({ queryKey: ['round', payout.data?.groupRoundId], queryFn: async () => (await api.get<GroupRound>(`/rounds/${payout.data?.groupRoundId}`)).data, enabled: Boolean(payout.data?.groupRoundId), retry: false });
  const status = useQuery({ queryKey: ['payout-status', payoutId], queryFn: async () => (await api.get<{ status: string; canMemberConfirm: boolean; hoursRemaining: number }>(`/payouts/${payoutId}/confirmation-status`)).data });

  const confirm = useForm<ConfirmValues>({ resolver: zodResolver(confirmPayoutSchema), defaultValues: { confirmationNote: 'I have received the payment.' } });
  const dispute = useForm<DisputeValues>({ resolver: zodResolver(disputeSchema), defaultValues: { reason: '', evidenceReference: '' } });

  const submitConfirm = async (values: ConfirmValues) => {
    setBusy(true);
    const response = await api.post(`/payouts/${payoutId}/confirm-received`, values);
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to confirm receipt', description: response.message, variant: 'error' }); return; }
    setConfirmOpen(false);
    push({ title: 'Your receipt confirmation has been recorded', variant: 'success' });
    queryClient.invalidateQueries({ queryKey: ['payout', payoutId] });
    queryClient.invalidateQueries({ queryKey: ['payouts'] });
    queryClient.invalidateQueries({ queryKey: ['receipts'] });
  };

  const submitDispute = async (values: DisputeValues) => {
    setBusy(true);
    const response = await api.post(`/payouts/${payoutId}/dispute`, values);
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to submit dispute', description: response.message, variant: 'error' }); return; }
    setDisputeOpen(false);
    dispute.reset();
    push({ title: 'Payout dispute submitted successfully', description: 'The organiser has been notified.', variant: 'success' });
    queryClient.invalidateQueries({ queryKey: ['payout', payoutId] });
    queryClient.invalidateQueries({ queryKey: ['payouts'] });
  };

  if (payout.isLoading) return <LoadingState />;
  if (!payout.data) return <EmptyState title="Payout not found" />;
  const item = payout.data;
  const canConfirm = status.data?.canMemberConfirm ?? item.status === 'SENT';

  return (
    <div className="mx-auto max-w-4xl space-y-5 animate-in">
      <Link href={group.data ? `/groups/${group.data.id}/payouts` : '/dashboard'} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-brand-600"><ArrowLeft className="h-4 w-4" />Back to payouts</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold text-ink">Payout to {item.beneficiaryName}</h1><p className="mt-1 text-sm text-muted">{group.data?.name} · Round {round.data?.roundNumber ?? '—'}</p></div>
        <PayoutStatusBadge status={item.status} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Payment details" subtitle="A receipt records what Adashi was told, not independent bank settlement." />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              {[
                ['Amount', formatCurrency(item.amount)],
                ['Payment method', item.paymentMethod.replace('_', ' ')],
                ['Transfer reference', item.paymentReference ?? '—'],
                ['Sent', formatDateTime(item.sentAt)],
                ['Confirmation deadline', formatDateTime(item.confirmationDeadline)],
                ['Confirmed at', formatDateTime(item.confirmedAt)],
              ].map(([label, value]) => <div key={label} className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">{label}</p><p className="tabular mt-1 text-sm font-bold text-ink">{value}</p></div>)}
              {item.note && <div className="sm:col-span-2 rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Note from organiser</p><p className="mt-1 text-sm text-ink">{item.note}</p></div>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Status history" />
            <CardBody className="space-y-3">
              <TimelineItem done label="Payout created" detail={formatDateTime(item.createdAt)} />
              <TimelineItem done={Boolean(item.sentAt)} label="Marked as sent by organiser" detail={formatDateTime(item.sentAt)} />
              <TimelineItem done={Boolean(payout.data?.receipt)} label="Receipt generated" detail={payout.data?.receipt?.receiptNumber ?? 'Pending'} />
              <TimelineItem done={isConfirmed(item.status) || item.status === 'DISPUTED'} label={item.confirmationMethod === 'ORGANISER' ? 'Recorded as received by organiser' : 'Confirmed by beneficiary'} detail={item.status === 'DISPUTED' ? 'Disputed by beneficiary' : formatDateTime(item.confirmedAt)} />
            </CardBody>
          </Card>
          {item.status === 'CONFIRMED_BY_ORGANISER' && <Card className="border-blue-200 bg-blue-50 p-5"><p className="flex items-center gap-2 font-bold text-info"><ShieldAlert className="h-5 w-5" />Organiser confirmation</p><p className="mt-2 text-sm text-info">{item.organiserConfirmationReason ?? 'Reason not recorded'}</p><p className="mt-2 text-xs text-info">This is not member confirmation. You can still dispute this payout.</p></Card>}
          {item.status === 'DISPUTED' && <Card className="border-danger/40 bg-red-50 p-5"><p className="font-bold text-danger">Dispute open</p><p className="mt-2 text-sm text-danger">{item.disputeReason}</p><p className="mt-2 text-xs text-danger">The original payout and receipt are preserved. Round progression is paused pending review.</p></Card>}
        </div>

        <div className="space-y-5">
          {item.status === 'SENT' && (
            <Card className="border-gold-400/50 bg-gold-100/60 p-5">
              <CalendarClock className="h-6 w-6 text-gold-500" />
              <p className="mt-3 font-bold text-ink">Confirmation window</p>
              <p className="tabular mt-1 text-lg font-extrabold text-ink">{formatCountdown(item.confirmationDeadline ?? null)}</p>
              <p className="mt-2 text-xs text-muted">Please confirm only after you have actually received the payment.</p>
              {canConfirm && <Button className="mt-4" fullWidth onClick={() => setConfirmOpen(true)}>Confirm I received this payment</Button>}
              <Button className="mt-2" variant="outline" fullWidth onClick={() => setDisputeOpen(true)}>Dispute payout</Button>
            </Card>
          )}
          {isConfirmed(item.status) && <Card className="p-5"><CheckCircle2 className="h-6 w-6 text-brand-500" /><p className="mt-3 font-bold text-ink">Receipt acknowledged</p><p className="mt-1 text-sm text-muted">Your confirmation is recorded with a timestamp and actor.</p></Card>}
          <Card>
            <CardHeader title="Receipt" />
            <CardBody className="space-y-3">
              {item.receipt ? <>
                <p className="text-xs text-muted">Receipt number</p><p className="font-bold text-ink">{item.receipt.receiptNumber}</p>
                <Badge tone={item.receipt.status === 'AVAILABLE' ? 'success' : 'warning'}>{item.receipt.status === 'AVAILABLE' ? 'Available' : 'Generating'}</Badge>
                <Link href={`/receipts?payoutId=${item.id}`}><Button variant="outline" size="sm" fullWidth><ReceiptText className="h-4 w-4" />View receipt</Button></Link>
              </> : <p className="text-sm text-muted">No receipt available for this payout.</p>}
            </CardBody>
          </Card>
          <Card className="p-5"><FileText className="h-5 w-5 text-brand-500" /><p className="mt-3 text-sm font-bold text-ink">Need help?</p><p className="mt-1 text-xs text-muted">If the amount or reference does not match what you received, raise a dispute so the organiser can review it.</p></Card>
        </div>
      </div>

      <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={confirm.handleSubmit(submitConfirm)} title="Confirm receipt" description="Please confirm that you have received the payout shown above." confirmLabel="Confirm I received this payment" loading={busy}>
        <form onSubmit={confirm.handleSubmit(submitConfirm)}><div className="rounded-xl bg-canvas p-3 text-sm"><div className="flex justify-between"><span className="text-muted">Amount</span><span className="tabular font-bold text-ink">{formatCurrency(item.amount)}</span></div><div className="mt-1 flex justify-between"><span className="text-muted">From</span><span className="font-bold text-ink">{group.data?.organiserName ?? 'Organiser'}</span></div></div><Field label="Confirmation note" className="mt-4"><Textarea rows={2} {...confirm.register('confirmationNote')} /></Field></form>
      </ConfirmDialog>

      <Dialog open={disputeOpen} onClose={() => setDisputeOpen(false)} title="Dispute this payout" description="Explain what does not match your records. The original payout will be preserved." size="sm"
        footer={<><Button variant="outline" onClick={() => setDisputeOpen(false)}>Cancel</Button><Button variant="danger" loading={busy} onClick={dispute.handleSubmit(submitDispute)}>Submit dispute</Button></>}>
        <form onSubmit={dispute.handleSubmit(submitDispute)} className="space-y-4">
          <Field label="Reason" error={dispute.formState.errors.reason?.message} required><Textarea rows={3} placeholder="I have not received the reported transfer." {...dispute.register('reason')} /></Field>
          <Field label="Evidence reference" hint="Optional"><Input placeholder="DISPUTE-REF-001" {...dispute.register('evidenceReference')} /></Field>
        </form>
      </Dialog>
    </div>
  );
}

function TimelineItem({ done, label, detail }: { done: boolean; label: string; detail?: string }) {
  return <div className="flex gap-3"><span className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${done ? 'bg-brand-500 text-white' : 'bg-navy-50 text-muted'}`}>{done ? '✓' : '·'}</span><div><p className={`text-sm font-semibold ${done ? 'text-ink' : 'text-muted'}`}>{label}</p>{detail && <p className="text-xs text-muted">{detail}</p>}</div></div>;
}
