'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarClock, CreditCard, HandCoins, ReceiptText, Users, Wallet } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, LoadingState, PayoutStatusBadge, ProgressBar, StatCard } from '@/components/ui';
import { formatCurrency, formatDate, percent } from '@/lib/utils';
import { ROUND_STATUS_LABEL } from '@/lib/constants';
import type { ContributionCycle, Group, GroupFinancialSummary, GroupRound, Payout } from '@/types';

export default function GroupOverviewPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const group = useQuery({ queryKey: ['group', groupId], queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data });
  const summary = useQuery({ queryKey: ['group-summary', groupId], queryFn: async () => (await api.get<GroupFinancialSummary>(`/reports/groups/${groupId}/summary`)).data, retry: false });
  const rounds = useQuery({ queryKey: ['rounds', groupId], queryFn: async () => (await api.get<GroupRound[]>(`/groups/${groupId}/rounds`)).data ?? [] });
  const cycles = useQuery({ queryKey: ['cycles', groupId], queryFn: async () => (await api.get<ContributionCycle[]>(`/rounds/${group?.data?.activeRoundId ?? ''}/cycles`)).data ?? [], enabled: Boolean(group.data?.activeRoundId), retry: false });
  const payouts = useQuery({ queryKey: ['payouts', groupId], queryFn: async () => (await api.get<Payout[]>(`/payouts?groupId=${groupId}&limit=10`)).data ?? [] });

  if (group.isLoading) return <LoadingState />;
  if (!group.data) return <EmptyState title="Group not found" />;
  const active = rounds.data?.find((round) => round.id === group.data?.activeRoundId) ?? rounds.data?.[0];

  return (
    <div className="space-y-5 animate-in">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Verified contributions" value={formatCurrency(summary.data?.totalVerified ?? '0', { compact: true })} icon={<Wallet className="h-5 w-5" />} tone="success" />
        <StatCard label="Outstanding" value={formatCurrency(summary.data?.totalOutstanding ?? '0', { compact: true })} icon={<CreditCard className="h-5 w-5" />} tone="warning" />
        <StatCard label="Total payouts" value={formatCurrency(summary.data?.totalPayouts ?? '0', { compact: true })} icon={<HandCoins className="h-5 w-5" />} />
        <StatCard label="Awaiting confirmation" value={String(summary.data?.awaitingConfirmation ?? 0)} icon={<ReceiptText className="h-5 w-5" />} tone="info" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title={active ? `Round ${active.roundNumber} overview` : 'No active round'} subtitle={active ? `${active.groupType === 'ROTATIONAL' ? 'Rotational' : 'Target-based'} Â· ${active.memberCount} members Â· ${active.planName} plan` : 'This group has no active round yet.'} action={active && <Badge tone={active.status === 'COMPLETED' ? 'info' : 'success'}>{ROUND_STATUS_LABEL[active.status]}</Badge>} />
            {active ? <CardBody className="space-y-5">
              {active.groupType === 'TARGET_BASED' ? <TargetProgress round={active} /> : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-muted">Current cycle</p><p className="mt-1 font-bold text-ink">{cycles.data?.find((cycle) => cycle.status === 'OPEN')?.beneficiaryName ?? 'Not started'}</p></div><div className="text-right"><p className="text-xs text-muted">Contribution due</p><p className="tabular mt-1 font-bold text-ink">{formatCurrency(active.contributionAmount)}</p></div></div>
                  <ProgressBar value={percent(summary.data?.totalVerified ?? '0', summary.data?.totalExpected ?? '1')} label="Round collection" />
                  <div><p className="mb-2 text-sm font-bold text-ink">Beneficiary order</p><ol className="space-y-2">{active.members.slice().sort((a, b) => a.payoutPosition - b.payoutPosition).map((member, index) => {
                    const cycle = cycles.data?.find((item) => item.beneficiaryRoundMemberId === member.id);
                    const payout = payouts.data?.find((item) => item.beneficiaryId === member.userId);
                    return <li key={member.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">{index + 1}</span><span className="flex-1 text-sm font-semibold text-ink">{member.name}</span><span className="text-xs text-muted">Cycle {cycle?.cycleNumber ?? 'â€”'}</span>{payout && <PayoutStatusBadge status={payout.status} />}</li>;
                  })}</ol></div>
                </>
              )}
              <div className="flex flex-wrap gap-2">
                <Link href={`/groups/${groupId}/${active.groupType === 'ROTATIONAL' ? 'cycles' : 'target'}`}><Button variant="outline" size="sm">{active.groupType === 'ROTATIONAL' ? 'View cycles' : 'View target'}</Button></Link>
                <Link href={`/groups/${groupId}/contributions`}><Button variant="outline" size="sm">Contributions</Button></Link>
                <Link href={`/groups/${groupId}/payouts`}><Button size="sm">Payouts <ArrowRight className="h-4 w-4" /></Button></Link>
              </div>
            </CardBody> : <EmptyState title="No round configured yet" description="Create and activate a round to start tracking activity." action={group.data.myRole === 'ORGANISER' ? <Link href={`/groups/${groupId}/rounds`}><Button>Manage rounds</Button></Link> : undefined} />}
          </Card>

          <Card>
            <CardHeader title="Members" action={<Link href={`/groups/${groupId}/members`} className="text-sm font-bold text-brand-600 hover:underline">View all</Link>} />
            <CardBody className="flex flex-wrap gap-2">{active?.members.slice(0, 6).map((member) => <div key={member.id} className="flex items-center gap-2 rounded-full bg-canvas px-3 py-2 text-sm"><span className="grid h-6 w-6 place-items-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700">{member.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><span className="font-medium text-ink">{member.name}</span></div>)}</CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card><CardHeader title="Group details" /><CardBody className="space-y-3 text-sm">
            {[
              ['Group code', group.data.groupCode],
              ['Organiser', group.data.organiserName],
              ['Collection method', group.data.collectionMethod === 'ORGANISER' ? 'Organiser collection' : 'Direct beneficiary collection'],
              ['Member limit', `${group.data.memberCount} / ${group.data.memberLimit}`],
              ['Created', formatDate(group.data.createdAt)],
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><span className="text-muted">{label}</span><span className="text-right font-semibold text-ink">{value}</span></div>)}
            <p className="border-t border-line pt-3 text-xs leading-relaxed text-muted">Adashi records payment activity. It does not hold this group’s funds.</p>
          </CardBody></Card>
          <Card><CardHeader title="Quick actions" /><CardBody className="grid gap-2">
            <Link href={`/groups/${groupId}/contributions`} className="flex items-center gap-3 rounded-xl bg-canvas p-3 text-sm font-semibold text-ink hover:bg-brand-50"><Wallet className="h-4 w-4 text-brand-500" />Contributions <ArrowRight className="ml-auto h-4 w-4 text-muted" /></Link>
            <Link href={`/groups/${groupId}/reports`} className="flex items-center gap-3 rounded-xl bg-canvas p-3 text-sm font-semibold text-ink hover:bg-brand-50"><CalendarClock className="h-4 w-4 text-brand-500" />Reports <ArrowRight className="ml-auto h-4 w-4 text-muted" /></Link>
            <Link href={`/groups/${groupId}/withdraw`} className="flex items-center gap-3 rounded-xl bg-canvas p-3 text-sm font-semibold text-ink hover:bg-brand-50"><Users className="h-4 w-4 text-brand-500" />Withdrawal request <ArrowRight className="ml-auto h-4 w-4 text-muted" /></Link>
          </CardBody></Card>
        </div>
      </div>
    </div>
  );
}

function TargetProgress({ round }: { round: GroupRound }) {
  const progress = useQuery({ queryKey: ['target-progress', round.id], queryFn: async () => (await api.get<{ targetAmount: string; totalVerifiedContributions: string; remainingAmount: string; progressPercentage: number; eligibleMemberCount: number }>(`/target-distributions/progress/${round.id}`)).data });
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3">{[
      ['Target', formatCurrency(round.targetAmount ?? '0')],
      ['Verified savings', formatCurrency(progress.data?.totalVerifiedContributions ?? '0')],
      ['Remaining', formatCurrency(progress.data?.remainingAmount ?? '0')],
    ].map(([label, value]) => <div key={label} className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">{label}</p><p className="tabular mt-1 font-bold text-ink">{value}</p></div>)}</div>
    <ProgressBar value={progress.data?.progressPercentage ?? 0} label="Target progress" />
    <p className="text-sm text-muted">{progress.data?.eligibleMemberCount ?? 0} eligible members. Distribution is equal among eligible members and requires organiser approval.</p>
  </div>;
}
