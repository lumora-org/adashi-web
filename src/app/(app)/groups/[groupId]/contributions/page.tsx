'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck, Clock3, FileCheck2, Filter, Plus, Upload, XCircle } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, ContributionStatusBadge, Dialog, EmptyState, Field, Input, LoadingState, Select, StatCard, Textarea, Tabs, useToast } from '@/components/ui';
import { contributionSchema, decisionSchema } from '@/lib/validations';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import type { Contribution, ContributionCycle, Group, GroupFinancialSummary, MemberFinancialSummary } from '@/types';

type ReportValues = z.infer<typeof contributionSchema>;
type DecisionValues = z.infer<typeof decisionSchema>;

export default function ContributionsPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [tab, setTab] = useState('ALL');
  const [reportOpen, setReportOpen] = useState(false);
  const [decision, setDecision] = useState<{ contribution: Contribution; mode: 'VERIFY' | 'REJECT' } | null>(null);
  const [busy, setBusy] = useState(false);

  const group = useQuery({ queryKey: ['group', groupId], queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data });
  const summary = useQuery({ queryKey: ['group-summary', groupId], queryFn: async () => (await api.get<GroupFinancialSummary>(`/reports/groups/${groupId}/summary`)).data, retry: false });
  const mySummary = useQuery({ queryKey: ['my-summary', groupId], queryFn: async () => (await api.get<MemberFinancialSummary>(`/reports/groups/${groupId}/my-summary`)).data });
  const roundId = group.data?.activeRoundId;
  const contributions = useQuery({
    queryKey: ['contributions', roundId],
    queryFn: async () => (await api.get<Contribution[]>(`/contributions?groupRoundId=${roundId}&limit=100`)).data ?? [],
    enabled: Boolean(roundId),
  });
  const cycles = useQuery({ queryKey: ['cycles', roundId], queryFn: async () => (await api.get<ContributionCycle[]>(`/rounds/${roundId}/cycles`)).data ?? [], enabled: Boolean(roundId), retry: false });

  const report = useForm<ReportValues>({ resolver: zodResolver(contributionSchema), defaultValues: { amount: group.data?.id === 'g-unity' ? '20000.00' : '', paymentDate: new Date().toISOString().slice(0, 10), paymentMethod: 'BANK_TRANSFER', transactionReference: '', note: '' } });
  const decide = useForm<DecisionValues>({ resolver: zodResolver(decisionSchema), defaultValues: { decision: 'VERIFY', reason: '', note: '' } });

  const isOrganiser = group.data?.myRole === 'ORGANISER';
  const openCycle = cycles.data?.find((cycle) => cycle.status === 'OPEN');
  const list = contributions.data?.filter((item) => tab === 'ALL' || item.status === tab) ?? [];

  const submitReport = async (values: ReportValues) => {
    setBusy(true);
    const response = await api.post('/contributions', {
      groupRoundId: roundId, contributionCycleId: openCycle?.id, amount: values.amount,
      paymentDate: new Date(values.paymentDate).toISOString(), paymentMethod: values.paymentMethod,
      transactionReference: values.transactionReference, note: values.note, evidenceName: values.evidenceName,
    });
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to report payment', description: response.message, variant: 'error' }); return; }
    setReportOpen(false);
    report.reset();
    push({ title: 'Payment reported successfully', description: 'It is awaiting organiser verification.', variant: 'success' });
    queryClient.invalidateQueries({ queryKey: ['contributions'] });
    queryClient.invalidateQueries({ queryKey: ['my-summary'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const submitDecision = async (values: DecisionValues) => {
    if (!decision) return;
    setBusy(true);
    const response = await api.post(`/contributions/${decision.contribution.id}/verify`, {
      decision: decision.mode, reason: values.reason, note: values.note,
    });
    setBusy(false);
    if (!response.success) { push({ title: 'Unable to update contribution', description: response.message, variant: 'error' }); return; }
    setDecision(null);
    decide.reset();
    push({ title: decision.mode === 'VERIFY' ? 'Contribution verified' : 'Contribution rejected', variant: 'success' });
    queryClient.invalidateQueries({ queryKey: ['contributions'] });
    queryClient.invalidateQueries({ queryKey: ['group-summary'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  if (group.isLoading) return <LoadingState />;

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-xl font-extrabold text-ink">Contributions</h2><p className="mt-1 text-sm text-muted">{isOrganiser ? 'Review reported payments and track what is still outstanding.' : 'Report your payments and follow their verification status.'}</p></div>
        {!isOrganiser && <Button onClick={() => setReportOpen(true)}><Plus className="h-4 w-4" />Report payment</Button>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Verified" value={formatCurrency(isOrganiser ? summary.data?.totalVerified ?? '0' : mySummary.data?.verifiedContributions ?? '0', { compact: true })} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
        <StatCard label="Awaiting verification" value={formatCurrency(isOrganiser ? summary.data?.totalReported ?? '0' : mySummary.data?.pendingContributions ?? '0', { compact: true })} icon={<Clock3 className="h-5 w-5" />} tone="warning" />
        <StatCard label="Outstanding" value={formatCurrency(isOrganiser ? summary.data?.totalOutstanding ?? '0' : mySummary.data?.outstandingContributions ?? '0', { compact: true })} icon={<ClipboardCheck className="h-5 w-5" />} />
        <StatCard label={isOrganiser ? 'Reported' : 'Rejected'} value={formatCurrency(isOrganiser ? summary.data?.totalReported ?? '0' : mySummary.data?.rejectedContributions ?? '0', { compact: true })} icon={<FileCheck2 className="h-5 w-5" />} tone="info" />
      </div>

      {!isOrganiser && openCycle && (
        <Card className="border-brand-500/30 bg-brand-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Current cycle</p><p className="mt-1 font-bold text-ink">{openCycle.beneficiaryName}</p><p className="mt-1 text-sm text-muted">Due {formatDate(openCycle.dueDate)} · Expected contribution is set by your group rules.</p></div>
            <p className="text-xs leading-relaxed text-brand-800">{group.data?.collectionMethod === 'ORGANISER' ? 'Pay the organiser using the account details shared by your group, then report it here.' : 'Pay the current beneficiary using the account details shared by your group, then report it here.'}<br />Adashi does not hold your money.</p>
          </div>
        </Card>
      )}

      {isOrganiser && contributions.data?.some((item) => item.status === 'REPORTED') && (
        <Card className="border-gold-400/50 bg-gold-100/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-ink">Payments awaiting your verification</p><p className="mt-1 text-sm text-muted">Check the transfer reference and evidence before verifying. Reported money is not verified money.</p></div><Badge tone="warning">{contributions.data.filter((item) => item.status === 'REPORTED').length} pending</Badge></div>
        </Card>
      )}

      <Card>
        <Tabs tabs={[{ id: 'ALL', label: 'All' }, { id: 'VERIFIED', label: 'Verified' }, { id: 'REPORTED', label: 'Awaiting verification' }, { id: 'REJECTED', label: 'Rejected' }, { id: 'EXPECTED', label: 'Awaiting payment' }]} active={tab} onChange={setTab} />
        {contributions.isLoading ? <LoadingState /> : list.length ? (
          <div className="divide-y divide-line">
            {list.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-bold text-ink">{isOrganiser ? item.memberName : `Cycle ${item.contributionCycleId ? 'contribution' : 'savings'}`}</p><ContributionStatusBadge status={item.status} /></div><p className="mt-1 text-xs text-muted">Paid {formatDate(item.paymentDate)} · {item.paymentMethod.replace('_', ' ')} {item.transactionReference ? `· ${item.transactionReference}` : ''}</p>{item.rejectionReason && <p className="mt-1 text-xs text-danger">Reason: {item.rejectionReason}</p>}</div>
                <div className="text-right"><p className="tabular font-extrabold text-ink">{formatCurrency(item.amount)}</p>{item.verifiedAt && <p className="text-xs text-muted">Verified {formatDate(item.verifiedAt)}</p>}</div>
                {isOrganiser && item.status === 'REPORTED' && <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { decide.reset({ decision: 'REJECT', reason: '', note: '' }); setDecision({ contribution: item, mode: 'REJECT' }); }}>Reject</Button><Button size="sm" onClick={() => { decide.reset({ decision: 'VERIFY', reason: '', note: '' }); setDecision({ contribution: item, mode: 'VERIFY' }); }}>Verify</Button></div>}
              </div>
            ))}
          </div>
        ) : <EmptyState title="No contribution records are available for this round." description={isOrganiser ? 'When members report payments, they will appear here for verification.' : 'Report a payment to start your contribution history.'} />}
      </Card>

      <Dialog open={reportOpen} onClose={() => setReportOpen(false)} title="Report a payment" description="Pay outside Adashi first, then record the details here for verification.">
        <form onSubmit={report.handleSubmit(submitReport)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount paid (₦)" error={report.formState.errors.amount?.message} required><Input inputMode="decimal" {...report.register('amount')} /></Field>
            <Field label="Payment date" error={report.formState.errors.paymentDate?.message} required><Input type="date" {...report.register('paymentDate')} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Payment method" required><Select {...report.register('paymentMethod')}><option value="BANK_TRANSFER">Bank transfer</option><option value="CASH">Cash</option><option value="OTHER">Other</option></Select></Field>
            <Field label="Transfer reference" hint="Bank reference where available"><Input placeholder="TRF123456" {...report.register('transactionReference')} /></Field>
          </div>
          <Field label="Evidence file name" hint="Record the name of the receipt you are attaching (stored privately)."><Input placeholder="transfer-receipt.jpg" {...report.register('evidenceName')} /></Field>
          <Field label="Note" hint="Optional"><Textarea rows={2} {...report.register('note')} /></Field>
          <p className="rounded-xl bg-canvas p-3 text-xs text-muted">Your payment will show as “Awaiting verification”. It is not verified until the organiser confirms it.</p>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button><Button type="submit" loading={busy}>Report payment</Button></div>
        </form>
      </Dialog>

      <Dialog open={Boolean(decision)} onClose={() => setDecision(null)} title={decision?.mode === 'VERIFY' ? 'Verify this payment' : 'Reject this payment'} description={decision ? `${decision.contribution.memberName} · ${formatCurrency(decision.contribution.amount)} · ${decision.contribution.transactionReference ?? 'No reference'}` : ''} size="sm"
        footer={<><Button variant="outline" onClick={() => setDecision(null)}>Cancel</Button><Button variant={decision?.mode === 'REJECT' ? 'danger' : 'primary'} loading={busy} onClick={decide.handleSubmit(submitDecision)}>{decision?.mode === 'VERIFY' ? 'Confirm verification' : 'Reject payment'}</Button></>}>
        <form className="space-y-4" onSubmit={decide.handleSubmit(submitDecision)}>
          <Field label={decision?.mode === 'VERIFY' ? 'Verification note' : 'Reason for rejection'} error={decide.formState.errors.reason?.message} required={decision?.mode === 'REJECT'}>
            <Textarea rows={3} placeholder={decision?.mode === 'VERIFY' ? 'Bank transfer confirmed' : 'The payment reference could not be confirmed'} {...decide.register('reason')} />
          </Field>
          <input type="hidden" {...decide.register('decision')} />
          <p className="text-xs text-muted">Verification is recorded with your name and timestamp and cannot be silently edited later.</p>
        </form>
      </Dialog>
    </div>
  );
}
