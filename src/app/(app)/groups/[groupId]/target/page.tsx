'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Calculator, CalendarClock, CheckCircle2, HandCoins, ShieldCheck, Target, Users, Wallet } from 'lucide-react';
import { api } from '@/lib/api/client';
import {
  Avatar, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, LoadingState,
  ProgressBar, StatCard, Textarea, useToast,
} from '@/components/ui';
import { addMoney, formatCurrency, formatDate } from '@/lib/utils';
import { ROUND_STATUS_LABEL } from '@/lib/constants';
import type {
  Contribution, DistributionItem, DistributionStatus, Group, GroupRound, RoundStatus, TargetDistribution,
} from '@/types';

type TargetProgress = {
  targetAmount: string;
  totalVerifiedContributions: string;
  remainingAmount: string;
  progressPercentage: number;
  eligibleMemberCount: number;
  status: RoundStatus;
  distributionId?: string;
};

type DistributionLookup = TargetDistribution | TargetDistribution[] | { items: TargetDistribution[] } | null;

const distributionTone: Record<DistributionStatus, 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand'> = {
  PENDING: 'neutral', DRAFT: 'neutral', CALCULATED: 'warning', PENDING_APPROVAL: 'info',
  APPROVED: 'info', DISTRIBUTING: 'brand', COMPLETED: 'success', CANCELLED: 'danger',
};

const itemTone: Record<DistributionItem['status'], 'neutral' | 'success' | 'warning' | 'danger'> = {
  PENDING: 'warning', PAID: 'success', DISPUTED: 'danger', CANCELLED: 'neutral',
};

function pickDistribution(raw: DistributionLookup, roundId: string): TargetDistribution | null {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw.find((item) => item.groupRoundId === roundId) ?? raw[0] ?? null;
  if ('groupRoundId' in raw) return raw;
  return raw.items?.[0] ?? null;
}

export default function TargetPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [calculation, setCalculation] = useState<TargetDistribution | null>(null);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [approvalNote, setApprovalNote] = useState('');

  const group = useQuery({ queryKey: ['group', groupId], queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data });
  const roundId = group.data?.activeRoundId ?? '';
  const round = useQuery({ queryKey: ['round', roundId], queryFn: async () => (await api.get<GroupRound>(`/rounds/${roundId}`)).data, enabled: Boolean(roundId), retry: false });
  const progress = useQuery({ queryKey: ['target-progress', roundId], queryFn: async () => (await api.get<TargetProgress>(`/target-distributions/progress/${roundId}`)).data, enabled: Boolean(roundId), retry: false });
  const contributions = useQuery({ queryKey: ['contributions', groupId, roundId], queryFn: async () => (await api.get<Contribution[]>(`/contributions?groupRoundId=${roundId}&limit=100`)).data ?? [], enabled: Boolean(roundId), retry: false });
  const lookup = useQuery({ queryKey: ['target-distributions', groupId, roundId], queryFn: async () => (await api.get<DistributionLookup>(`/target-distributions?groupRoundId=${roundId}`)).data, enabled: Boolean(roundId), retry: false });

  const discovered = pickDistribution(lookup.data ?? null, roundId);
  const distribution = calculation ?? discovered;
  const distributionId = distribution?.id ?? progress.data?.distributionId ?? '';
  const isOrganiser = group.data?.myRole === 'ORGANISER';
  const reached = (progress.data?.progressPercentage ?? 0) >= 100;

  const myShare = useQuery({
    queryKey: ['target-my-share', distributionId],
    queryFn: async () => (await api.get<DistributionItem | null>(`/target-distributions/${distributionId}/my-share`)).data,
    enabled: Boolean(distributionId) && !isOrganiser,
    retry: false,
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['target-distributions'] }),
      queryClient.invalidateQueries({ queryKey: ['target-progress'] }),
      queryClient.invalidateQueries({ queryKey: ['target-my-share'] }),
      queryClient.invalidateQueries({ queryKey: ['contributions'] }),
      queryClient.invalidateQueries({ queryKey: ['payouts'] }),
      queryClient.invalidateQueries({ queryKey: ['group-summary'] }),
      queryClient.invalidateQueries({ queryKey: ['group', groupId] }),
      queryClient.invalidateQueries({ queryKey: ['round', roundId] }),
    ]);
  };

  const calculate = useMutation({
    mutationFn: async () => api.post<TargetDistribution>(`/target-distributions/${roundId}/calculate`, { calculationNote: 'Target reached; prepare equal distribution.' }),
    onSuccess: async (response) => {
      if (!response.success) {
        push({ title: 'Could not calculate distribution', description: response.message ?? 'Please try again.', variant: 'error' });
        return;
      }
      setCalculation(response.data);
      await invalidateAll();
      push({ title: 'Distribution calculated', description: response.message ?? 'Review the equal shares before approving.', variant: 'success' });
    },
    onError: (error: Error) => push({ title: 'Could not calculate distribution', description: error.message, variant: 'error' }),
  });

  const approve = useMutation({
    mutationFn: async () => api.post<TargetDistribution>(`/target-distributions/${distributionId}/approve`, { approvalNote }),
    onSuccess: async (response) => {
      if (!response.success) {
        push({ title: 'Could not approve distribution', description: response.message ?? 'Please try again.', variant: 'error' });
        return;
      }
      setCalculation(response.data);
      await invalidateAll();
      setApprovalOpen(false);
      setApprovalNote('');
      push({ title: 'Distribution approved', description: response.message ?? 'Individual payout obligations were created.', variant: 'success' });
    },
    onError: (error: Error) => push({ title: 'Could not approve distribution', description: error.message, variant: 'error' }),
  });

  const memberSummaries = useMemo(() => {
    const members = new Map<string, { memberId: string; memberName: string; verifiedTotal: string; verifiedCount: number }>();
    for (const item of contributions.data ?? []) {
      const entry = members.get(item.memberId) ?? { memberId: item.memberId, memberName: item.memberName, verifiedTotal: '0.00', verifiedCount: 0 };
      if (item.status === 'VERIFIED') {
        entry.verifiedTotal = addMoney(entry.verifiedTotal, item.amount);
        entry.verifiedCount += 1;
      }
      members.set(item.memberId, entry);
    }
    return Array.from(members.values()).sort((a, b) => a.memberName.localeCompare(b.memberName));
  }, [contributions.data]);

  if (group.isLoading || (roundId && (round.isLoading || progress.isLoading))) return <LoadingState label="Loading target savings…" />;
  if (!group.data) return <EmptyState title="Group not found" description="This group may no longer be available to you." />;
  if (!roundId || !round.data) return <EmptyState title="No active round" description="An active target-based round is needed before savings can be tracked." icon={<Target className="h-6 w-6" />} />;

  const status = round.data.status ?? progress.data?.status;
  const approved = distribution?.status === 'APPROVED' || distribution?.status === 'DISTRIBUTING' || distribution?.status === 'COMPLETED';

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Target-based savings</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-ink">Shared savings target</h2>
          <p className="mt-1 text-sm text-muted">Members may save different amounts. Once approved, the distributable total is shared equally among eligible members.</p>
        </div>
        {status && <Badge tone={status === 'COMPLETED' ? 'success' : status === 'CANCELLED' ? 'danger' : 'brand'}>{ROUND_STATUS_LABEL[status]}</Badge>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Target amount" value={formatCurrency(progress.data?.targetAmount ?? round.data.targetAmount ?? '0')} icon={<Target className="h-5 w-5" />} />
        <StatCard label="Verified savings" value={formatCurrency(progress.data?.totalVerifiedContributions ?? '0')} hint="Only verified payments count" icon={<Wallet className="h-5 w-5" />} tone="success" />
        <StatCard label="Remaining" value={formatCurrency(progress.data?.remainingAmount ?? '0')} icon={<HandCoins className="h-5 w-5" />} tone="warning" />
        <StatCard label="Eligible members" value={String(progress.data?.eligibleMemberCount ?? 0)} icon={<Users className="h-5 w-5" />} tone="info" />
      </div>

      <Card>
        <CardHeader title="Target progress" subtitle={`Deadline: ${formatDate(round.data.targetDeadline ?? round.data.expectedEndDate)}`} />
        <CardBody className="space-y-4">
          <ProgressBar value={progress.data?.progressPercentage ?? 0} label="Savings progress" />
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Progress</p><p className="tabular mt-1 font-bold text-ink">{progress.data?.progressPercentage ?? 0}%</p></div>
            <div className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Eligible members</p><p className="tabular mt-1 font-bold text-ink">{progress.data?.eligibleMemberCount ?? 0}</p></div>
            <div className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">Deadline</p><p className="mt-1 font-bold text-ink">{formatDate(round.data.targetDeadline ?? round.data.expectedEndDate)}</p></div>
          </div>
          <p className="flex items-start gap-2 text-xs text-muted"><CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />Target progress is reported by the platform. Approval is required before any equal share is prepared for payout.</p>
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Member contributions" subtitle="Verified totals and payment counts — shares stay equal regardless of amount saved" />
            {memberSummaries.length ? (
              <CardBody className="space-y-2">
                {memberSummaries.map((member) => (
                  <div key={member.memberId} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                    <Avatar name={member.memberName} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{member.memberName}</span>
                    <span className="tabular text-sm font-bold text-ink">{formatCurrency(member.verifiedTotal)}</span>
                    <Badge tone="neutral">{member.verifiedCount} verified {member.verifiedCount === 1 ? 'payment' : 'payments'}</Badge>
                  </div>
                ))}
                <p className="pt-1 text-xs text-muted">Different contribution amounts do not change the equal share calculated by the platform.</p>
              </CardBody>
            ) : <EmptyState title="No contributions recorded yet" description="Verified contributions will appear here as members save towards the target." icon={<Wallet className="h-6 w-6" />} />}
          </Card>

          <Card>
            <CardHeader
              title="Distribution preview"
              subtitle={distribution ? `Calculated ${formatDate(distribution.calculatedAt)}` : 'No distribution calculated yet'}
              action={distribution && <Badge tone={distributionTone[distribution.status]}>{distribution.status.replace(/_/g, ' ')}</Badge>}
            />
            {distribution ? (
              <CardBody className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    ['Distributable total', formatCurrency(distribution.totalDistributableAmount)],
                    ['Eligible members', String(distribution.eligibleMemberCount)],
                    ['Equal share', formatCurrency(distribution.equalShareAmount)],
                    ['Remaining minor units', formatCurrency(distribution.remainingMinorUnits)],
                  ].map(([label, value]) => <div key={label} className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">{label}</p><p className="tabular mt-1 font-bold text-ink">{value}</p></div>)}
                </div>
                <div>
                  <p className="mb-2 text-sm font-bold text-ink">Individual allocations</p>
                  <div className="space-y-2">
                    {distribution.items.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center gap-2.5 rounded-xl border border-line px-3 py-2.5">
                        <Avatar name={item.memberName} size="sm" />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{item.memberName}</span>
                        <span className="tabular text-sm font-bold text-ink">{formatCurrency(item.allocatedAmount)}</span>
                        <Badge tone={itemTone[item.status]}>{item.status.charAt(0) + item.status.slice(1).toLowerCase()}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted">All amounts above are calculated by the platform. Approval creates one payout obligation per eligible member.</p>
              </CardBody>
            ) : (
              <EmptyState
                title={reached ? 'Target reached — ready to calculate' : 'Target not reached yet'}
                description={reached ? 'Calculate the equal distribution to preview each member’s share.' : 'The organiser can calculate the distribution once verified savings reach the target.'}
                icon={<Calculator className="h-6 w-6" />}
                action={isOrganiser && reached ? <Button size="sm" loading={calculate.isPending} onClick={() => calculate.mutate()}>Calculate distribution</Button> : undefined}
              />
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {!isOrganiser && (
            <Card>
              <CardHeader title="My expected share" subtitle="Equal share prepared by the platform" />
              <CardBody className="space-y-3">
                {myShare.isLoading ? <LoadingState label="Checking your share…" /> : myShare.data ? (
                  <>
                    <p className="tabular text-2xl font-extrabold text-ink">{formatCurrency(myShare.data.allocatedAmount)}</p>
                    <Badge tone={itemTone[myShare.data.status]}>{myShare.data.status.charAt(0) + myShare.data.status.slice(1).toLowerCase()}</Badge>
                    <p className="flex items-start gap-2 text-xs text-muted"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-500" />This is not yet paid. It becomes payable only when the organiser marks your payout as sent.</p>
                  </>
                ) : <p className="text-sm text-muted">No share has been calculated for this round yet.</p>}
              </CardBody>
            </Card>
          )}

          {isOrganiser && (
            <Card>
              <CardHeader title="Organiser actions" subtitle="Calculation and approval are recorded on the platform" />
              <CardBody className="space-y-3">
                <Button variant="outline" fullWidth loading={calculate.isPending} disabled={!reached} onClick={() => calculate.mutate()}>
                  <Calculator className="h-4 w-4" />Calculate distribution
                </Button>
                {!reached && <p className="text-xs text-muted">Verify contributions until the target is reached before calculating.</p>}
                <Button fullWidth disabled={!distributionId || approved} onClick={() => setApprovalOpen(true)}>
                  <ShieldCheck className="h-4 w-4" />Approve distribution
                </Button>
                <p className="flex items-start gap-2 text-xs text-muted"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />Approval creates individual payout obligations and cannot be undone silently.</p>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="How distribution works" />
            <CardBody className="space-y-2 text-xs leading-relaxed text-muted">
              <p>1. Members save toward the shared target; only verified contributions count.</p>
              <p>2. The organiser calculates the distributable total and equal share.</p>
              <p>3. Approval creates one payout per eligible member.</p>
              <p>4. A share is only paid once its payout is marked sent.</p>
            </CardBody>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={approvalOpen}
        onClose={() => setApprovalOpen(false)}
        onConfirm={() => approve.mutate()}
        title="Approve this distribution?"
        description="This will create individual payout obligations for every eligible member."
        confirmLabel="Approve distribution"
        loading={approve.isPending}
      >
        <div className="space-y-3">
          <p className="rounded-lg bg-gold-100/60 p-3 text-xs font-semibold text-[#8a5a06]">Approval cannot be undone silently. Each member will see a payout obligation and may dispute it if something is wrong.</p>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-ink">Approval note</span>
            <Textarea rows={3} value={approvalNote} onChange={(event) => setApprovalNote(event.target.value)} placeholder="Record why this distribution is being approved" />
          </label>
        </div>
      </ConfirmDialog>
    </div>
  );
}
