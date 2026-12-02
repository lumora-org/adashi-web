'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle, CircleDollarSign, Clock3, CreditCard, HandCoins, Info,
  ReceiptText, Wallet,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import {
  Button, Card, CardBody, CardHeader, ContributionStatusBadge, EmptyState,
  LoadingState, PayoutStatusBadge, Select, StatCard, useToast,
} from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/utils';
import type {
  Contribution, Group, GroupFinancialSummary, GroupRound, MemberFinancialSummary, Payout,
} from '@/types';

export default function ReportsPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const { push } = useToast();
  const [selectedRoundId, setSelectedRoundId] = useState('');

  const group = useQuery({
    queryKey: ['group', groupId],
    queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data,
  });
  const rounds = useQuery({
    queryKey: ['rounds', groupId],
    queryFn: async () => (await api.get<GroupRound[]>(`/groups/${groupId}/rounds`)).data ?? [],
  });

  const effectiveRoundId = selectedRoundId || group.data?.activeRoundId || rounds.data?.[0]?.id || '';
  const encodedRoundId = effectiveRoundId ? encodeURIComponent(effectiveRoundId) : '';
  const roundParam = encodedRoundId ? `?roundId=${encodedRoundId}` : '';
  const listParam = `?limit=10${encodedRoundId ? `&roundId=${encodedRoundId}` : ''}`;

  const organiserSummary = useQuery({
    queryKey: ['report-summary', groupId, effectiveRoundId],
    queryFn: async () => (await api.get<GroupFinancialSummary>(`/reports/groups/${groupId}/summary${roundParam}`)).data,
    enabled: group.data?.myRole === 'ORGANISER',
    retry: false,
  });
  const memberSummary = useQuery({
    queryKey: ['report-my-summary', groupId, effectiveRoundId],
    queryFn: async () => (await api.get<MemberFinancialSummary>(`/reports/groups/${groupId}/my-summary${roundParam}`)).data,
    enabled: Boolean(group.data),
    retry: false,
  });
  const contributions = useQuery({
    queryKey: ['report-contributions', groupId, effectiveRoundId],
    queryFn: async () => (await api.get<Contribution[]>(`/reports/groups/${groupId}/contributions${listParam}`)).data ?? [],
  });
  const payouts = useQuery({
    queryKey: ['report-payouts', groupId, effectiveRoundId],
    queryFn: async () => (await api.get<Payout[]>(`/reports/groups/${groupId}/payouts${listParam}`)).data ?? [],
  });

  const exportReport = useMutation({
    mutationFn: () => api.post<{ url?: string }>(`/reports/groups/${groupId}/export`, {
      roundId: effectiveRoundId || null,
      reportType: 'FINANCIAL_SUMMARY',
      format: 'PDF',
    }),
    onSuccess: (response) => {
      if (response.success) {
        push({ title: 'Export requested', description: 'Your PDF report is being prepared.', variant: 'success' });
      } else {
        push({ title: 'Export is being prepared', description: response.message ?? 'Report generation is not available yet. Please try again later.', variant: 'info' });
      }
    },
    onError: () => push({ title: 'Export is being prepared', description: 'We could not start the export right now. Please try again later.', variant: 'info' }),
  });

  if (group.isLoading || rounds.isLoading) return <LoadingState />;
  if (!group.data) return <EmptyState title="Group not found" />;

  const isOrganiser = group.data.myRole === 'ORGANISER';
  if (memberSummary.isLoading || contributions.isLoading || payouts.isLoading || (isOrganiser && organiserSummary.isLoading)) {
    return <LoadingState label="Loading report…" />;
  }

  const summary = isOrganiser ? organiserSummary.data : null;
  const personal = memberSummary.data;
  if (!summary && !personal) {
    return <EmptyState title="Report unavailable" description="We could not load the financial records for this group. Please try again later." />;
  }

  return (
    <div className="space-y-5 animate-in">
      <Card className="border-gold-400/50 bg-gold-100/60">
        <CardBody className="flex items-start gap-3 p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold-500" />
          <div>
            <p className="font-bold text-ink">About these figures</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">Every figure comes from authoritative backend records. A contribution merely reported by a member is not verified money — only records verified by the organiser count as verified. Outstanding amounts, disputes and refund obligations are shown separately.</p>
          </div>
        </CardBody>
      </Card>

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Financial summary</h2>
            <p className="mt-1 text-sm text-muted">{summary ? 'Organiser view — all group records' : 'Your personal summary'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {rounds.data?.length ? (
              <Select value={effectiveRoundId} onChange={(event) => setSelectedRoundId(event.target.value)} className="h-10 w-auto min-w-[9rem]" aria-label="Filter by round">
                <option value="">Latest round</option>
                {rounds.data.map((round) => <option key={round.id} value={round.id}>Round {round.roundNumber}</option>)}
              </Select>
            ) : null}
            <Button variant="outline" size="sm" loading={exportReport.isPending} onClick={() => exportReport.mutate()}>
              <ReceiptText className="h-4 w-4" />Export report
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {summary ? (
            <>
              <StatCard label="Verified contributions" value={formatCurrency(summary.totalVerified)} icon={<Wallet className="h-5 w-5" />} tone="success" />
              <StatCard label="Outstanding" value={formatCurrency(summary.totalOutstanding)} icon={<CreditCard className="h-5 w-5" />} tone="warning" />
              <StatCard label="Confirmed payouts" value={formatCurrency(summary.confirmedPayouts)} icon={<HandCoins className="h-5 w-5" />} tone="info" />
              <StatCard label="Disputed payouts" value={formatCurrency(summary.disputedPayouts)} icon={<AlertCircle className="h-5 w-5" />} tone="danger" />
              <StatCard label="Refund obligations" value={formatCurrency(summary.refundObligations)} icon={<ReceiptText className="h-5 w-5" />} tone="warning" />
              <StatCard label="Pending withdrawals" value={String(summary.pendingWithdrawals ?? 0)} icon={<Clock3 className="h-5 w-5" />} />
            </>
          ) : (
            <>
              <StatCard label="Verified contributions" value={formatCurrency(personal?.verifiedContributions)} icon={<Wallet className="h-5 w-5" />} tone="success" />
              <StatCard label="Awaiting verification" value={formatCurrency(personal?.pendingContributions)} icon={<Clock3 className="h-5 w-5" />} tone="warning" />
              <StatCard label="Outstanding" value={formatCurrency(personal?.outstandingContributions)} icon={<CreditCard className="h-5 w-5" />} tone="warning" />
              <StatCard label="Rejected" value={formatCurrency(personal?.rejectedContributions)} icon={<AlertCircle className="h-5 w-5" />} tone="danger" />
              <StatCard label="Amount received" value={formatCurrency(personal?.amountReceived)} icon={<HandCoins className="h-5 w-5" />} tone="info" />
              <StatCard label="Expected payout" value={formatCurrency(personal?.expectedPayout)} icon={<CircleDollarSign className="h-5 w-5" />} />
            </>
          )}
        </div>
        {!summary && <p className="mt-3 text-xs text-muted">The organiser-level report is not available for your role, so your own records are shown instead.</p>}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recent contributions" subtitle="Latest 10 contribution records" />
          {contributions.data?.length ? (
            <CardBody className="space-y-2">
              {contributions.data.map((contribution) => (
                <div key={contribution.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{contribution.memberName}</p>
                    <p className="mt-0.5 text-xs text-muted">{formatDate(contribution.paymentDate)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular text-sm font-bold text-ink">{formatCurrency(contribution.amount)}</p>
                    <div className="mt-1"><ContributionStatusBadge status={contribution.status} /></div>
                  </div>
                </div>
              ))}
            </CardBody>
          ) : <EmptyState title="No contributions" description="Contribution records for this round will appear here." />}
        </Card>

        <Card>
          <CardHeader title="Recent payouts" subtitle="Latest 10 payout records" />
          {payouts.data?.length ? (
            <CardBody className="space-y-2">
              {payouts.data.map((payout) => (
                <div key={payout.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{payout.beneficiaryName}</p>
                    <p className="mt-0.5 text-xs text-muted">{formatDate(payout.sentAt ?? payout.createdAt)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular text-sm font-bold text-ink">{formatCurrency(payout.amount)}</p>
                    <div className="mt-1"><PayoutStatusBadge status={payout.status} /></div>
                  </div>
                </div>
              ))}
            </CardBody>
          ) : <EmptyState title="No payouts" description="Payout records for this round will appear here." />}
        </Card>
      </div>
    </div>
  );
}
