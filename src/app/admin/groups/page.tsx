'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Eye, RotateCcw, ShieldOff, UsersRound } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, Dialog, EmptyState, Field, LoadingState, Textarea, useToast } from '@/components/ui';
import { GROUP_STATUS_LABEL, GROUP_TYPES, ROUND_STATUS_LABEL } from '@/lib/constants';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Group, GroupRound } from '@/types';

type MembershipView = { id: string; groupId: string; userId: string; role: 'ORGANISER' | 'MEMBER'; status: string; joinedAt: string };
type GroupDetails = { group: Group; members: MembershipView[]; rounds: GroupRound[] };
type Target = Pick<Group, 'id' | 'name' | 'status'>;

const statusTone = (status: string) => status === 'ACTIVE' ? 'success' as const : status === 'SUSPENDED' ? 'danger' as const : status === 'COMPLETED' || status === 'CLOSED' ? 'neutral' as const : 'warning' as const;

export default function AdminGroupsPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const groups = useQuery({ queryKey: ['admin', 'groups'], queryFn: async () => (await api.get<Group[]>('/admin/groups')).data ?? [] });
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const [target, setTarget] = React.useState<Target | null>(null);
  const [suspendOpen, setSuspendOpen] = React.useState(false);
  const [reactivateOpen, setReactivateOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');

  const details = useQuery({
    queryKey: ['admin', 'groups', detailId],
    queryFn: async () => (await api.get<GroupDetails>(`/admin/groups/${detailId}`)).data,
    enabled: Boolean(detailId),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'groups'] });
  const suspend = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.post(`/admin/groups/${id}/suspend`, { reason }),
    onSuccess: (response) => { refresh(); setSuspendOpen(false); setTarget(null); setReason(''); push({ title: 'Group suspended', description: response.message ?? 'No financial records were changed.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to suspend group', description: 'Check your permissions and try again.', variant: 'error' }),
  });
  const reactivate = useMutation({
    mutationFn: ({ id }: { id: string }) => api.post(`/admin/groups/${id}/reactivate`),
    onSuccess: (response) => { refresh(); setReactivateOpen(false); setTarget(null); push({ title: 'Group restored', description: response.message ?? 'The group is active again.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to reactivate group', description: 'Check your permissions and try again.', variant: 'error' }),
  });

  const openSuspend = (group: Target) => { setTarget(group); setReason(''); setSuspendOpen(true); };
  const openReactivate = (group: Target) => { setTarget(group); setReactivateOpen(true); };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <p className="text-sm font-semibold text-brand-600">Admin portal · Groups</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Group oversight</h1>
        <p className="mt-1 text-sm text-muted">Inspect groups, members and rounds. Suspension never deletes or edits financial records.</p>
      </div>

      <Card className="flex items-start gap-3 border-gold-400/50 bg-gold-100/60 p-4">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-gold-500" />
        <p className="text-sm text-ink"><strong>Suspension is non-destructive.</strong> Contributions, payouts, withdrawals and their audit trails remain intact and unchanged.</p>
      </Card>

      <Card>
        <CardHeader title="All groups" subtitle={`${groups.data?.length ?? 0} groups on the platform`} />
        {groups.isLoading ? <LoadingState label="Loading groups…" /> : groups.data?.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Group</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Organiser</th><th className="px-5 py-3">Members</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Round</th><th className="px-5 py-3 text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {groups.data.map((group) => (
                    <tr key={group.id} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="px-5 py-3"><p className="font-semibold text-ink">{group.name}</p><p className="text-xs text-muted">{group.groupCode}</p></td>
                      <td className="px-5 py-3 text-muted">{group.groupType === 'ROTATIONAL' ? 'Rotational' : 'Target-based'}</td>
                      <td className="px-5 py-3 text-muted">{group.organiserName}</td>
                      <td className="tabular px-5 py-3 font-semibold text-ink">{group.memberCount}/{group.memberLimit}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(group.status)}>{GROUP_STATUS_LABEL[group.status]}</Badge></td>
                      <td className="px-5 py-3 text-muted">Round {group.activeRoundNumber ?? '—'}</td>
                      <td className="px-5 py-3"><div className="flex justify-end gap-1.5"><GroupActions group={group} onDetails={() => setDetailId(group.id)} onSuspend={() => openSuspend(group)} onReactivate={() => openReactivate(group)} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {groups.data.map((group) => (
                <Card key={group.id} className="p-4">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-bold text-ink">{group.name}</p><p className="text-xs text-muted">{group.groupCode} · {group.organiserName}</p></div><Badge tone={statusTone(group.status)}>{GROUP_STATUS_LABEL[group.status]}</Badge></div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs"><div><span className="block text-muted">Type</span><span className="font-semibold text-ink">{group.groupType === 'ROTATIONAL' ? 'Rotational' : 'Target-based'}</span></div><div><span className="block text-muted">Members</span><span className="tabular font-semibold text-ink">{group.memberCount}/{group.memberLimit}</span></div><div><span className="block text-muted">Round</span><span className="font-semibold text-ink">{group.activeRoundNumber ?? '—'}</span></div></div>
                  <div className="mt-3 flex flex-wrap gap-2"><GroupActions group={group} onDetails={() => setDetailId(group.id)} onSuspend={() => openSuspend(group)} onReactivate={() => openReactivate(group)} /></div>
                </Card>
              ))}
            </div>
          </>
        ) : <EmptyState title="No groups found" description="Groups created by organisers will appear here." icon={<UsersRound className="h-6 w-6" />} />}
      </Card>

      <Dialog open={Boolean(detailId)} onClose={() => setDetailId(null)} title="Group details" description={details.data?.group?.name} size="lg">
        {details.isLoading ? <LoadingState label="Loading group details…" /> : details.data?.group ? (
          <GroupDetailsView detail={details.data} />
        ) : <EmptyState title="Group unavailable" description="This group could not be loaded." />}
      </Dialog>

      <Dialog open={suspendOpen} onClose={() => { setSuspendOpen(false); setTarget(null); setReason(''); }} title="Suspend group" description={`${target?.name ?? 'This group'} will be paused. Financial records are untouched.`} size="sm"
        footer={<><Button variant="outline" onClick={() => setSuspendOpen(false)}>Cancel</Button><Button variant="danger" loading={suspend.isPending} onClick={() => { if (!target) return; if (!reason.trim()) { push({ title: 'Reason required', description: 'Record why this group is being suspended.', variant: 'error' }); return; } suspend.mutate({ id: target.id, reason: reason.trim() }); }}>Suspend group</Button></>}>
        <Field label="Reason" required hint="Saved to the immutable audit log.">
          <Textarea rows={4} placeholder="Explain why this group is being suspended" value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </Dialog>

      <ConfirmDialog open={reactivateOpen} onClose={() => { setReactivateOpen(false); setTarget(null); }} onConfirm={() => target && reactivate.mutate({ id: target.id })} loading={reactivate.isPending}
        title="Reactivate group" description={`Restore ${target?.name ?? 'this group'} to active status?`} confirmLabel="Reactivate" />
    </div>
  );
}

function GroupDetailsView({ detail }: { detail: GroupDetails }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Status', GROUP_STATUS_LABEL[detail.group.status]],
          ['Type', GROUP_TYPES.find((item) => item.value === detail.group.groupType)?.label ?? detail.group.groupType],
          ['Members', `${detail.group.memberCount}/${detail.group.memberLimit}`],
          ['Created', formatDate(detail.group.createdAt)],
          ['Collection', detail.group.collectionMethod.replace(/_/g, ' ').toLowerCase()],
          ['Organiser', detail.group.organiserName],
        ].map(([label, value]) => <div key={label} className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">{label}</p><p className="mt-1 truncate text-sm font-bold text-ink">{value}</p></div>)}
      </div>
      <p className="text-sm font-bold text-ink">Members ({detail.members.length})</p>
      <div className="space-y-2">
        {detail.members.length ? detail.members.map((member) => (
          <div key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-sm">
            <span className="min-w-0 truncate font-medium text-ink">User {member.userId}</span>
            <div className="flex items-center gap-2"><Badge tone={member.role === 'ORGANISER' ? 'brand' : 'neutral'}>{member.role.toLowerCase()}</Badge><Badge tone={statusTone(member.status)}>{member.status.replace(/_/g, ' ').toLowerCase()}</Badge></div>
          </div>
        )) : <EmptyState title="No members" />}
      </div>
      <p className="text-sm font-bold text-ink">Rounds ({detail.rounds.length})</p>
      <div className="space-y-2">
        {detail.rounds.length ? detail.rounds.map((round) => (
          <div key={round.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-sm">
            <div className="min-w-0"><span className="font-semibold text-ink">Round {round.roundNumber}</span><span className="ml-2 tabular text-xs text-muted">{formatCurrency(round.contributionAmount)} per member</span></div>
            <Badge tone={statusTone(round.status)}>{ROUND_STATUS_LABEL[round.status] ?? round.status}</Badge>
          </div>
        )) : <EmptyState title="No rounds yet" />}
      </div>
    </div>
  );
}

function GroupActions({ group, onDetails, onSuspend, onReactivate }: { group: Target; onDetails: () => void; onSuspend: () => void; onReactivate: () => void }) {
  return (
    <>
      <Button size="sm" variant="ghost" onClick={onDetails}><Eye className="h-3.5 w-3.5" />Details</Button>
      {group.status === 'ACTIVE' || group.status === 'PENDING_PAYMENT' || group.status === 'DRAFT' ? (
        <Button size="sm" variant="outline" onClick={onSuspend}><ShieldOff className="h-3.5 w-3.5" />Suspend</Button>
      ) : (
        <Button size="sm" variant="outline" onClick={onReactivate}><RotateCcw className="h-3.5 w-3.5" />Reactivate</Button>
      )}
    </>
  );
}
