'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CheckCircle2, Info, Plus, Users, Wallet } from 'lucide-react';
import { api } from '@/lib/api/client';
import {
  Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, Dialog, EmptyState,
  Field, Input, LoadingState, Select, useToast,
} from '@/components/ui';
import { FREQUENCIES, GROUP_TYPES, ROUND_STATUS_LABEL } from '@/lib/constants';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Frequency, Group, GroupRound, GroupType, RoundStatus } from '@/types';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';

const ACTIVE_STATUSES: RoundStatus[] = ['ACTIVE', 'IN_PROGRESS', 'AWAITING_DISTRIBUTION', 'PENDING_PAYMENT'];

const ROUND_TONE: Record<RoundStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PENDING_PAYMENT: 'warning',
  ACTIVE: 'success',
  IN_PROGRESS: 'success',
  AWAITING_DISTRIBUTION: 'warning',
  COMPLETED: 'info',
  CANCELLED: 'danger',
};

interface NewRoundForm {
  groupType: GroupType;
  amount: string;
  frequency: Frequency;
  startDate: string;
}

export default function RoundsPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [startOpen, setStartOpen] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState<NewRoundForm>({
    groupType: 'ROTATIONAL',
    amount: '',
    frequency: 'MONTHLY',
    startDate: new Date().toISOString().slice(0, 10),
  });

  const group = useQuery({
    queryKey: ['group', groupId],
    queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data,
  });
  const rounds = useQuery({
    queryKey: ['rounds', groupId],
    queryFn: async () => (await api.get<GroupRound[]>(`/groups/${groupId}/rounds`)).data ?? [],
  });

  const isOrganiser = group.data?.myRole === 'ORGANISER';
  const activeRound = rounds.data?.find((round) => ACTIVE_STATUSES.includes(round.status));
  const hasActiveRound = Boolean(activeRound);

  const invalidateRoundData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['rounds', groupId] }),
      queryClient.invalidateQueries({ queryKey: ['group', groupId] }),
      queryClient.invalidateQueries({ queryKey: ['cycles', groupId] }),
      queryClient.invalidateQueries({ queryKey: ['group-summary', groupId] }),
    ]);
  };

  const startRound = useMutation({
    mutationFn: async (values: NewRoundForm) => {
      const amount = Number(values.amount).toFixed(2);
      const response = await api.post<GroupRound>(`/groups/${groupId}/rounds`, {
        groupType: values.groupType,
        contributionAmount: values.groupType === 'ROTATIONAL' ? amount : '0.00',
        contributionFrequency: values.frequency,
        startDate: values.startDate,
        expectedEndDate: '',
        targetAmount: values.groupType === 'TARGET_BASED' ? amount : '0.00',
        targetDeadline: '',
        allowVariableContributions: values.groupType === 'TARGET_BASED',
        payoutOrder: [] as string[],
      });
      if (!response.success) throw new Error(response.message ?? 'Unable to start the round.');
      return response.data;
    },
    onSuccess: async () => {
      await invalidateRoundData();
      setStartOpen(false);
      setFormError('');
      setForm((current) => ({ ...current, amount: '' }));
      push({
        title: 'Round created',
        description: 'It starts in draft. Activate it once a purchase or free entitlement is verified.',
        variant: 'success',
      });
    },
    onError: (error) => push({ title: 'Unable to start round', description: error.message, variant: 'error' }),
  });

  const completeRound = useMutation({
    mutationFn: async (roundId: string) => {
      const response = await api.post<GroupRound>(`/rounds/${roundId}/complete`);
      if (!response.success) throw new Error(response.message ?? 'Unable to complete the round.');
      return response.data;
    },
    onSuccess: async () => {
      await invalidateRoundData();
      setConfirmComplete(false);
      push({ title: 'Round completed', description: 'The round is now read-only and kept in your history.', variant: 'success' });
    },
    onError: (error) => {
      setConfirmComplete(false);
      push({ title: 'Round not completed', description: error.message, variant: 'error' });
    },
  });

  const submitNewRound = () => {
    const amount = Number(form.amount);
    if (!form.startDate) {
      setFormError('Choose a start date.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Enter an amount greater than zero.');
      return;
    }
    setFormError('');
    startRound.mutate(form);
  };

  if (group.isLoading || rounds.isLoading) return <LoadingState />;
  if (!group.data) return <EmptyState title="Group not found" />;

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Rounds</h2>
          <p className="mt-1 text-sm text-muted">Full history of this group&apos;s rounds. Completed rounds are read-only.</p>
        </div>
        {isOrganiser && !hasActiveRound && (
          <Button size="sm" onClick={() => setStartOpen(true)}><Plus className="h-4 w-4" />Start new round</Button>
        )}
      </div>

      <Card className="border-gold-400/50 bg-gold-100/60">
        <CardBody className="flex items-start gap-3 p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold-500" />
          <div>
            <p className="font-bold text-ink">Activation requirement</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">A new round starts in DRAFT. It can only be activated after a verified purchase for the round or an available free Starter entitlement. Finishing the active round is required before another one can begin.</p>
          </div>
        </CardBody>
      </Card>

      {rounds.data?.length ? (
        <div className="space-y-3">
          {rounds.data.map((round) => {
            const readOnly = round.status === 'COMPLETED' || round.status === 'CANCELLED';
            const isActive = ACTIVE_STATUSES.includes(round.status);
            return (
              <Card key={round.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-sm font-bold text-brand-700">R{round.roundNumber}</span>
                    <div className="min-w-0">
                      <p className="font-bold text-ink">Round {round.roundNumber}</p>
                      <p className="text-xs text-muted">{round.groupType === 'ROTATIONAL' ? 'Rotational' : 'Target-based'} · {round.planName} plan</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={ROUND_TONE[round.status]}>{ROUND_STATUS_LABEL[round.status]}</Badge>
                    {readOnly && <Badge tone="neutral">Read-only</Badge>}
                  </div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div><p className="text-xs text-muted">Start date</p><p className="mt-0.5 text-sm font-semibold text-ink">{formatDate(round.startDate)}</p></div>
                  <div><p className="text-xs text-muted">Completion date</p><p className="mt-0.5 text-sm font-semibold text-ink">{formatDate(round.actualEndDate)}</p></div>
                  <div><p className="flex items-center gap-1 text-xs text-muted"><Users className="h-3.5 w-3.5" />Members</p><p className="mt-0.5 text-sm font-semibold text-ink">{round.memberCount}</p></div>
                  <div><p className="flex items-center gap-1 text-xs text-muted"><Wallet className="h-3.5 w-3.5" />{round.groupType === 'TARGET_BASED' ? 'Target' : 'Contribution'}</p><p className="tabular mt-0.5 text-sm font-semibold text-ink">{formatCurrency(round.groupType === 'TARGET_BASED' ? round.targetAmount ?? '0' : round.contributionAmount)}</p></div>
                </div>
                {isActive && isOrganiser && (
                  <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                    <Button size="sm" variant="secondary" onClick={() => setConfirmComplete(true)}>
                      <CheckCircle2 className="h-4 w-4" />Complete this round
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card><EmptyState title="No rounds yet" description={isOrganiser ? 'Start a new round to begin tracking contributions and payouts.' : 'The organiser has not created a round yet.'} icon={<CalendarClock className="h-6 w-6" />} /></Card>
      )}

      <Dialog
        open={startOpen}
        onClose={() => { setStartOpen(false); setFormError(''); }}
        title="Start new round"
        description="Create the next round for this group. It will be saved as a draft."
        footer={<>
          <Button variant="outline" onClick={() => { setStartOpen(false); setFormError(''); }}>Cancel</Button>
          <Button loading={startRound.isPending} onClick={submitNewRound}>Create round</Button>
        </>}
      >
        <div className="space-y-4">
          <Field label="Adashi type" required>
            <Select value={form.groupType} onChange={(event) => setForm((current) => ({ ...current, groupType: event.target.value as GroupType }))}>
              {GROUP_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={form.groupType === 'TARGET_BASED' ? 'Savings target (₦)' : 'Contribution amount (₦)'} error={formError && formError.includes('amount') ? formError : undefined} required>
              <Input inputMode="decimal" value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} placeholder={form.groupType === 'TARGET_BASED' ? '1000000' : '20000'} />
            </Field>
            <Field label="Frequency" required>
              <Select value={form.frequency} onChange={(event) => setForm((current) => ({ ...current, frequency: event.target.value as Frequency }))}>
                {FREQUENCIES.map((frequency) => <option key={frequency.value} value={frequency.value}>{frequency.label}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Start date" required>
            <Input type="date" value={form.startDate} onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))} />
          </Field>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-danger">{formError}</p>}
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0" />Activation requires a verified purchase or an available free entitlement. The round starts in DRAFT and can be reviewed before activation.</p>
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmComplete}
        onClose={() => setConfirmComplete(false)}
        onConfirm={() => { if (activeRound) completeRound.mutate(activeRound.id); }}
        title="Complete this round"
        description="The backend checks the round before completing it."
        confirmLabel="Complete round"
        loading={completeRound.isPending}
      >
        <p className="text-sm leading-relaxed text-muted">All payouts must be confirmed and all withdrawal settlements resolved. The backend verifies these records when you confirm; if anything is outstanding or disputed, the request is rejected and nothing changes.</p>
      </ConfirmDialog>
    </div>
  );
}
