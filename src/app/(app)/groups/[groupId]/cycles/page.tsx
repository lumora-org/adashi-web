'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarClock, CheckCircle2, ChevronDown, Clock3, RefreshCw, User, Wallet } from 'lucide-react';
import { api } from '@/lib/api/client';
import {
  Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, LoadingState,
  PayoutStatusBadge, StatCard, Stepper, useToast,
} from '@/components/ui';
import { cn, formatCurrency, formatDate, percent } from '@/lib/utils';
import type {
  ContributionCycle, CycleStatus, Group, GroupFinancialSummary, GroupRound, Payout,
} from '@/types';

const STAGES = ['Contributions expected', 'Verified', 'Payout ready', 'Sent', 'Receipt confirmed', 'Next cycle'];

const cycleTone: Record<CycleStatus, 'neutral' | 'brand' | 'success' | 'danger'> = {
  UPCOMING: 'neutral', OPEN: 'brand', CLOSED: 'success', CANCELLED: 'danger',
};

function cycleLabel(status: CycleStatus) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function stageFor(cycle: ContributionCycle | undefined, payout: Payout | undefined, collectionPercent: number) {
  if (!cycle) return -1;
  if (payout) {
    if (payout.status === 'DISPUTED') return 3;
    if (payout.status === 'CONFIRMED_BY_MEMBER' || payout.status === 'CONFIRMED_BY_ORGANISER') return cycle.status === 'CLOSED' ? 5 : 4;
    if (payout.status === 'SENT') return 3;
    if (payout.status === 'CANCELLED') return 1;
    return 2;
  }
  if (cycle.status === 'CLOSED') return 2;
  return collectionPercent >= 100 ? 1 : 0;
}

export default function CyclesPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [generateOpen, setGenerateOpen] = useState(false);
  const [expandedCycle, setExpandedCycle] = useState<string | null>(null);

  const group = useQuery({ queryKey: ['group', groupId], queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data });
  const roundId = group.data?.activeRoundId ?? '';
  const round = useQuery({ queryKey: ['round', roundId], queryFn: async () => (await api.get<GroupRound>(`/rounds/${roundId}`)).data, enabled: Boolean(roundId), retry: false });
  const cycles = useQuery({ queryKey: ['cycles', groupId, roundId], queryFn: async () => (await api.get<ContributionCycle[]>(`/rounds/${roundId}/cycles`)).data ?? [], enabled: Boolean(roundId), retry: false });
  const payouts = useQuery({ queryKey: ['payouts', groupId, roundId], queryFn: async () => (await api.get<Payout[]>(`/payouts?groupRoundId=${roundId}&limit=50`)).data ?? [], enabled: Boolean(roundId), retry: false });
  const summary = useQuery({ queryKey: ['group-summary', groupId], queryFn: async () => (await api.get<GroupFinancialSummary>(`/reports/groups/${groupId}/summary?roundId=${roundId}`)).data, enabled: Boolean(roundId), retry: false });

  const generate = useMutation({
    mutationFn: async () => {
      const current = round.data;
      if (!current) throw new Error('Round details are not available yet.');
      return api.post<ContributionCycle[]>('/rounds/' + current.id + '/cycles/generate', {
        firstCycleDate: current.startDate,
        frequency: current.contributionFrequency,
        beneficiaryOrder: current.members.map((member) => member.id),
      });
    },
    onSuccess: async (response) => {
      if (!response.success) {
        push({ title: 'Could not generate cycles', description: response.message ?? 'Please try again.', variant: 'error' });
        return;
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cycles'] }),
        queryClient.invalidateQueries({ queryKey: ['group-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['payouts'] }),
        queryClient.invalidateQueries({ queryKey: ['group', groupId] }),
        queryClient.invalidateQueries({ queryKey: ['round', roundId] }),
      ]);
      setGenerateOpen(false);
      push({ title: 'Cycle schedule generated', description: response.message ?? 'The beneficiary order is now in effect.', variant: 'success' });
    },
    onError: (error: Error) => push({ title: 'Could not generate cycles', description: error.message, variant: 'error' }),
  });

  if (group.isLoading) return <LoadingState label="Loading cycles…" />;
  if (!group.data) return <EmptyState title="Group not found" description="This group may no longer be available to you." />;
  if (!roundId) return <EmptyState title="No active round" description="Generate or activate a round before managing its cycles." icon={<CalendarClock className="h-6 w-6" />} />;

  const isOrganiser = group.data.myRole === 'ORGANISER';
  const allCycles = cycles.data ?? [];
  const allPayouts = payouts.data ?? [];
  const currentCycle = allCycles.find((cycle) => cycle.status === 'OPEN') ?? allCycles.find((cycle) => cycle.status === 'UPCOMING') ?? allCycles[0];
  const payoutFor = (cycle: ContributionCycle) => allPayouts.find((payout) => payout.beneficiaryName === cycle.beneficiaryName);
  const currentPayout = currentCycle ? payoutFor(currentCycle) : undefined;
  const collectionPercent = percent(summary.data?.totalVerified ?? '0', summary.data?.totalExpected ?? '0');
  const stage = stageFor(currentCycle, currentPayout, collectionPercent);
  const disputed = allPayouts.find((payout) => payout.status === 'DISPUTED');

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Rotational savings</p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-ink">Cycle schedule</h2>
          <p className="mt-1 text-sm text-muted">One beneficiary per cycle, in the agreed order. Only verified contributions count.</p>
        </div>
        {isOrganiser && (
          <Button variant="outline" size="sm" loading={generate.isPending} disabled={!round.data} onClick={() => setGenerateOpen(true)}>
            <RefreshCw className="h-4 w-4" />Generate cycles
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Current cycle" value={currentCycle ? `Cycle ${currentCycle.cycleNumber}` : '—'} hint={`${allCycles.length} cycle${allCycles.length === 1 ? '' : 's'} scheduled`} icon={<RefreshCw className="h-5 w-5" />} />
        <StatCard label="Current beneficiary" value={currentCycle?.beneficiaryName ?? '—'} hint={currentCycle ? cycleLabel(currentCycle.status) : 'No cycle yet'} icon={<User className="h-5 w-5" />} tone="info" />
        <StatCard label="Contribution deadline" value={formatDate(currentCycle?.dueDate)} hint={currentCycle ? `${formatDate(currentCycle.cycleStartDate)} – ${formatDate(currentCycle.cycleEndDate)}` : 'Not scheduled'} icon={<Clock3 className="h-5 w-5" />} tone="warning" />
        <StatCard label="Verified collection" value={`${collectionPercent}%`} hint={`${formatCurrency(summary.data?.totalVerified ?? '0')} of ${formatCurrency(summary.data?.totalExpected ?? '0')}`} icon={<Wallet className="h-5 w-5" />} tone="success" />
      </div>

      {disputed && (
        <Card className="border-danger/40 bg-red-50/60">
          <CardBody className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div>
              <p className="font-bold text-ink">Progress paused pending review</p>
              <p className="mt-1 text-sm text-muted">A payout to {disputed.beneficiaryName} is disputed. Resolve the dispute before advancing this cycle.</p>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="How a cycle progresses" subtitle="The highlighted stage is where this round stands right now." />
        <CardBody className="space-y-4">
          <Stepper steps={STAGES} current={stage} />
          <div className="rounded-xl bg-canvas p-3 text-sm text-muted">
            {stage < 0 ? 'No cycle has been scheduled yet.' : (
              <>
                <span className="font-bold text-ink">{STAGES[stage]}</span>
                {stage === 3 && currentPayout?.status === 'DISPUTED' ? ' — Progress paused pending review.' : ' — this is the current stage for the active cycle.'}
              </>
            )}
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Beneficiary order" subtitle="Expected cycle and payout outcome for each member" />
            {round.data?.members.length ? (
              <CardBody className="space-y-2">
                {round.data.members.slice().sort((a, b) => a.payoutPosition - b.payoutPosition).map((member, index) => {
                  const cycle = allCycles.find((item) => item.beneficiaryRoundMemberId === member.id) ?? allCycles.find((item) => item.beneficiaryName === member.name);
                  const payout = allPayouts.find((item) => item.beneficiaryName === member.name) ?? allPayouts.find((item) => item.beneficiaryId === member.userId);
                  return (
                    <div key={member.id} className="rounded-xl border border-line px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">{index + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{member.name}</span>
                        <span className="text-xs text-muted">Cycle {cycle?.cycleNumber ?? '—'}</span>
                        {payout ? <PayoutStatusBadge status={payout.status} /> : <Badge tone="neutral">No payout</Badge>}
                      </div>
                      {payout?.status === 'DISPUTED' && <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-danger"><AlertTriangle className="h-3.5 w-3.5" />Progress paused pending review</p>}
                    </div>
                  );
                })}
              </CardBody>
            ) : <EmptyState title="No members in this round" description="Members must be added before a beneficiary order can be shown." />}
          </Card>

          <Card>
            <CardHeader title="All cycles" subtitle="Tap a cycle to see its dates and payout status" />
            {allCycles.length ? (
              <CardBody className="space-y-2">
                {allCycles.slice().sort((a, b) => a.cycleNumber - b.cycleNumber).map((cycle) => {
                  const payout = payoutFor(cycle);
                  const open = expandedCycle === cycle.id;
                  return (
                    <div key={cycle.id} className="overflow-hidden rounded-xl border border-line">
                      <button type="button" onClick={() => setExpandedCycle(open ? null : cycle.id)} className="flex w-full flex-wrap items-center gap-2.5 px-3 py-3 text-left hover:bg-canvas/60" aria-expanded={open}>
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-50 text-xs font-bold text-ink">{cycle.cycleNumber}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-ink">{cycle.beneficiaryName}</span>
                          <span className="block text-xs text-muted">Due {formatDate(cycle.dueDate)}</span>
                        </span>
                        <Badge tone={cycleTone[cycle.status]}>{cycleLabel(cycle.status)}</Badge>
                        {payout ? <PayoutStatusBadge status={payout.status} /> : <Badge tone="neutral">No payout</Badge>}
                        <ChevronDown className={cn('h-4 w-4 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
                      </button>
                      {open && (
                        <div className="space-y-2 border-t border-line bg-canvas/60 px-4 py-3 text-xs">
                          <div className="flex flex-wrap justify-between gap-2"><span className="text-muted">Contribution due by</span><span className="font-semibold text-ink">{formatDate(cycle.dueDate)}</span></div>
                          <div className="flex flex-wrap justify-between gap-2"><span className="text-muted">Cycle window</span><span className="font-semibold text-ink">{formatDate(cycle.cycleStartDate)} – {formatDate(cycle.cycleEndDate)}</span></div>
                          <div className="flex flex-wrap justify-between gap-2"><span className="text-muted">Cycle status</span><Badge tone={cycleTone[cycle.status]}>{cycleLabel(cycle.status)}</Badge></div>
                          <div className="flex flex-wrap justify-between gap-2"><span className="text-muted">Payout status</span>{payout ? <PayoutStatusBadge status={payout.status} /> : <span className="font-semibold text-ink">No payout recorded yet</span>}</div>
                          {payout?.status === 'DISPUTED' && <p className="flex items-center gap-1.5 font-semibold text-danger"><AlertTriangle className="h-3.5 w-3.5" />Progress paused pending review</p>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardBody>
            ) : <EmptyState title="No cycles yet" description="An organiser can generate the schedule from the agreed beneficiary order." icon={<CalendarClock className="h-6 w-6" />} />}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Collection progress" subtitle="Verified money only" />
            <CardBody className="space-y-3">
              <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="text-muted">Verified</span><span className="tabular font-bold text-ink">{formatCurrency(summary.data?.totalVerified ?? '0')}</span></div>
              <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="text-muted">Expected</span><span className="tabular font-bold text-ink">{formatCurrency(summary.data?.totalExpected ?? '0')}</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-navy-50"><div className="h-full rounded-full bg-brand-500 transition-[width] duration-500" style={{ width: `${collectionPercent}%` }} /></div>
              <p className="flex items-start gap-2 text-xs text-muted"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />Reported payments are not counted until the organiser verifies them.</p>
            </CardBody>
          </Card>
          {isOrganiser && (
            <Card>
              <CardHeader title="Organiser controls" />
              <CardBody className="space-y-3 text-sm text-muted">
                <p>Generating cycles applies the current beneficiary order and rebuilds the schedule from the round start date.</p>
                <p className="font-semibold text-danger">Regenerating replaces the existing cycle schedule.</p>
                <Button variant="outline" size="sm" fullWidth loading={generate.isPending} disabled={!round.data} onClick={() => setGenerateOpen(true)}><RefreshCw className="h-4 w-4" />Generate cycles</Button>
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        onConfirm={() => generate.mutate()}
        title="Generate the cycle schedule?"
        description="This creates one cycle per member in the current beneficiary order."
        confirmLabel="Generate cycles"
        loading={generate.isPending}
      >
        <div className="space-y-2 text-sm text-muted">
          <p>First cycle date: <span className="font-semibold text-ink">{formatDate(round.data?.startDate)}</span></p>
          <p>Frequency: <span className="font-semibold text-ink">{round.data?.contributionFrequency ?? '—'}</span></p>
          <p>Beneficiaries: <span className="font-semibold text-ink">{round.data?.members.length ?? 0}</span></p>
          <p className="rounded-lg bg-gold-100/60 p-3 font-semibold text-[#8a5a06]">Regenerating replaces the existing cycle schedule. Any current cycle dates and ordering will be overwritten.</p>
        </div>
      </ConfirmDialog>
    </div>
  );
}
