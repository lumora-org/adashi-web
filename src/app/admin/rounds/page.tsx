'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ClipboardList, Eye, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, Dialog, EmptyState, LoadingState, ProgressBar, useToast } from '@/components/ui';
import { ROUND_STATUS_LABEL } from '@/lib/constants';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { GroupRound, RoundStatus } from '@/types';

type AdminRound = GroupRound & { unresolvedObligations: number };

const progressByStatus: Record<RoundStatus, number> = {
  DRAFT: 10, PENDING_PAYMENT: 20, ACTIVE: 40, IN_PROGRESS: 60,
  AWAITING_DISTRIBUTION: 80, COMPLETED: 100, CANCELLED: 0,
};
const statusTone = (status: string) => status === 'COMPLETED' ? 'success' as const : status === 'CANCELLED' ? 'danger' as const : status === 'IN_PROGRESS' || status === 'AWAITING_DISTRIBUTION' ? 'info' as const : status === 'ACTIVE' ? 'brand' as const : 'warning' as const;

export default function AdminRoundsPage() {
  const { push } = useToast();
  const rounds = useQuery({ queryKey: ['admin', 'rounds'], queryFn: async () => (await api.get<AdminRound[]>('/admin/rounds')).data ?? [] });
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const details = useQuery({
    queryKey: ['admin', 'rounds', detailId],
    queryFn: async () => (await api.get<GroupRound>(`/admin/rounds/${detailId}`)).data,
    enabled: Boolean(detailId),
  });

  const refresh = async () => {
    await rounds.refetch();
    push({ title: 'Rounds refreshed', description: 'The latest round data is shown.', variant: 'info' });
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600">Admin portal · Rounds</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Round oversight</h1>
          <p className="mt-1 text-sm text-muted">Every round across the platform, with its obligations and progress.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="h-4 w-4" />Refresh</Button>
      </div>

      <Card className="flex items-start gap-3 border-gold-400/50 bg-gold-100/60 p-4">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-gold-500" />
        <p className="text-sm text-ink"><strong>Administrators cannot silently mark rounds complete.</strong> Completion follows the organiser’s process and requires every payout obligation resolved.</p>
      </Card>

      <Card>
        <CardHeader title="All rounds" subtitle={`${rounds.data?.length ?? 0} rounds recorded`} />
        {rounds.isLoading ? <LoadingState label="Loading rounds…" /> : rounds.data?.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Round</th><th className="px-5 py-3">Group</th><th className="px-5 py-3">Plan</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Unresolved</th><th className="px-5 py-3">Progress</th><th className="px-5 py-3 text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {rounds.data.map((round) => (
                    <tr key={round.id} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="px-5 py-3"><p className="font-semibold text-ink">Round {round.roundNumber}</p><p className="text-xs text-muted">{formatDate(round.startDate)}</p></td>
                      <td className="px-5 py-3 text-muted">{round.groupName}</td>
                      <td className="px-5 py-3 text-muted">{round.planName}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(round.status)}>{ROUND_STATUS_LABEL[round.status] ?? round.status}</Badge></td>
                      <td className="tabular px-5 py-3 font-semibold text-ink">{round.unresolvedObligations}</td>
                      <td className="w-40 px-5 py-3"><ProgressBar value={progressByStatus[round.status] ?? 0} /></td>
                      <td className="px-5 py-3 text-right"><Button size="sm" variant="ghost" onClick={() => setDetailId(round.id)}><Eye className="h-3.5 w-3.5" />Details</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {rounds.data.map((round) => (
                <Card key={round.id} className="p-4">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-bold text-ink">Round {round.roundNumber} · {round.groupName}</p><p className="text-xs text-muted">{round.planName} · {formatDate(round.startDate)}</p></div><Badge tone={statusTone(round.status)}>{ROUND_STATUS_LABEL[round.status] ?? round.status}</Badge></div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted"><span>Unresolved obligations</span><span className="tabular font-bold text-ink">{round.unresolvedObligations}</span></div>
                  <div className="mt-2"><ProgressBar value={progressByStatus[round.status] ?? 0} /></div>
                  <Button size="sm" variant="ghost" className="mt-3" onClick={() => setDetailId(round.id)}><Eye className="h-3.5 w-3.5" />Details</Button>
                </Card>
              ))}
            </div>
          </>
        ) : <EmptyState title="No rounds found" description="Rounds created by organisers will appear here." icon={<ClipboardList className="h-6 w-6" />} />}
      </Card>

      <Dialog open={Boolean(detailId)} onClose={() => setDetailId(null)} title="Round details" description={details.data ? `${details.data.groupName} · Round ${details.data.roundNumber}` : undefined} size="lg">
        {details.isLoading ? <LoadingState label="Loading round details…" /> : details.data ? (
          <RoundDetailsView round={details.data} />
        ) : <EmptyState title="Round unavailable" description="This round could not be loaded." />}
      </Dialog>
    </div>
  );
}

function RoundDetailsView({ round }: { round: GroupRound }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Status', ROUND_STATUS_LABEL[round.status] ?? round.status],
          ['Group', round.groupName],
          ['Plan', round.planName],
          ['Type', round.groupType === 'ROTATIONAL' ? 'Rotational' : 'Target-based'],
          ['Contribution', `${formatCurrency(round.contributionAmount)} / ${round.contributionFrequency.toLowerCase()}`],
          ['Members', String(round.memberCount)],
          ['Start date', formatDate(round.startDate)],
          ['Expected end', formatDate(round.expectedEndDate)],
        ].map(([label, value]) => <div key={label} className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">{label}</p><p className="mt-1 truncate text-sm font-bold text-ink">{value}</p></div>)}
      </div>
      <div>
        <p className="text-sm font-bold text-ink">Members ({round.members.length})</p>
        <div className="mt-2 space-y-2">
          {round.members.length ? round.members.map((member) => (
            <div key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-sm">
              <span className="font-medium text-ink">{member.name}</span>
              <div className="flex flex-wrap items-center gap-2"><span className="tabular text-xs text-muted">{formatCurrency(member.agreedContributionAmount)}</span><Badge tone={member.participationStatus === 'ACTIVE' ? 'success' : 'neutral'}>{member.participationStatus.replace(/_/g, ' ').toLowerCase()}</Badge></div>
            </div>
          )) : <EmptyState title="No members" />}
        </div>
      </div>
    </div>
  );
}
