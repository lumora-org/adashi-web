'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, RotateCcw, Search, ShieldOff, Users } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Avatar, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, Dialog, EmptyState, Field, Input, LoadingState, Select, Textarea, useToast } from '@/components/ui';
import { formatDate } from '@/lib/utils';
import type { AccountStatus, AdminUserView } from '@/types';

type Action = 'suspend' | 'reactivate' | 'revoke' | null;
type Target = Pick<AdminUserView, 'id' | 'fullName' | 'accountStatus'>;

const statusTone = (status: string) => status === 'ACTIVE' ? 'success' as const : status === 'SUSPENDED' ? 'danger' as const : 'neutral' as const;

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const users = useQuery({ queryKey: ['admin', 'users'], queryFn: async () => (await api.get<AdminUserView[]>('/admin/users')).data ?? [] });
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState<'ALL' | AccountStatus>('ALL');
  const [action, setAction] = React.useState<Action>(null);
  const [target, setTarget] = React.useState<Target | null>(null);
  const [reason, setReason] = React.useState('');

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });

  const mutate = (path: string, body?: Record<string, unknown>) => api.post(path, body);
  const suspend = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => mutate(`/admin/users/${id}/suspend`, { reason }),
    onSuccess: (response) => { refresh(); close(); push({ title: 'Account suspended', description: response.message ?? 'A reason was recorded in the audit log.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to suspend', description: 'Check your permissions and try again.', variant: 'error' }),
  });
  const reactivate = useMutation({
    mutationFn: ({ id }: { id: string }) => mutate(`/admin/users/${id}/reactivate`),
    onSuccess: (response) => { refresh(); close(); push({ title: 'Account reactivated', description: response.message ?? 'The account is active again.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to reactivate', description: 'Check your permissions and try again.', variant: 'error' }),
  });
  const revoke = useMutation({
    mutationFn: ({ id }: { id: string }) => mutate(`/admin/users/${id}/revoke-sessions`),
    onSuccess: (response) => { close(); push({ title: 'Sessions revoked', description: response.message ?? 'All active sessions were ended.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to revoke sessions', description: 'Check your permissions and try again.', variant: 'error' }),
  });

  function close() { setAction(null); setTarget(null); setReason(''); }
  function open(next: Exclude<Action, null>, user: Target) { setTarget(user); setAction(next); setReason(''); }

  const filtered = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    return (users.data ?? []).filter((user) => {
      if (status !== 'ALL' && user.accountStatus !== status) return false;
      if (!term) return true;
      return `${user.fullName} ${user.email} ${user.phoneNumber ?? ''}`.toLowerCase().includes(term);
    });
  }, [users.data, search, status]);

  const confirmSuspend = () => {
    if (!target) return;
    if (!reason.trim()) { push({ title: 'Reason required', description: 'Record why this account is being suspended.', variant: 'error' }); return; }
    suspend.mutate({ id: target.id, reason: reason.trim() });
  };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <p className="text-sm font-semibold text-brand-600">Admin portal · Users</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">User management</h1>
        <p className="mt-1 text-sm text-muted">Search accounts and take audited actions. Passwords and tokens are never shown.</p>
      </div>

      <Card>
        <CardHeader title="All users" subtitle={`${filtered.length} of ${users.data?.length ?? 0} accounts`} action={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted" /><Input className="pl-10" placeholder="Search name, email or phone" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search users" /></div>
            <Select value={status} onChange={(event) => setStatus(event.target.value as 'ALL' | AccountStatus)} aria-label="Filter by status" className="sm:w-40">
              <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="DEACTIVATED">Deactivated</option>
            </Select>
          </div>
        } />
        {users.isLoading ? <LoadingState label="Loading users…" /> : filtered.length === 0 ? (
          <EmptyState title="No users found" description="Try a different search term or status filter." icon={<Users className="h-6 w-6" />} />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">User</th><th className="px-5 py-3">Phone</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Verification</th><th className="px-5 py-3">Groups</th><th className="px-5 py-3 text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {filtered.map((user) => (
                    <tr key={user.id} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="px-5 py-3"><div className="flex items-center gap-3"><Avatar name={user.fullName} size="sm" /><div className="min-w-0"><p className="truncate font-semibold text-ink">{user.fullName}</p><p className="truncate text-xs text-muted">{user.email}</p></div></div></td>
                      <td className="tabular px-5 py-3 text-muted">{user.phoneNumber ?? '—'}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(user.accountStatus)}>{user.accountStatus.toLowerCase()}</Badge></td>
                      <td className="px-5 py-3"><Badge tone={user.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>{user.verificationStatus === 'VERIFIED' ? 'Verified' : 'Pending'}</Badge></td>
                      <td className="tabular px-5 py-3 font-semibold text-ink">{user.groupsCount}</td>
                      <td className="px-5 py-3"><div className="flex justify-end gap-1.5"><UserActions user={user} open={open} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {filtered.map((user) => (
                <Card key={user.id} className="p-4">
                  <div className="flex items-start gap-3"><Avatar name={user.fullName} size="sm" /><div className="min-w-0 flex-1"><p className="truncate font-bold text-ink">{user.fullName}</p><p className="truncate text-xs text-muted">{user.email}</p></div><Badge tone={statusTone(user.accountStatus)}>{user.accountStatus.toLowerCase()}</Badge></div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div><span className="block text-muted">Phone</span><span className="tabular font-semibold text-ink">{user.phoneNumber ?? '—'}</span></div><div><span className="block text-muted">Verification</span><span className="font-semibold text-ink">{user.verificationStatus === 'VERIFIED' ? 'Verified' : 'Pending'}</span></div><div><span className="block text-muted">Groups</span><span className="tabular font-semibold text-ink">{user.groupsCount}</span></div><div><span className="block text-muted">Joined</span><span className="font-semibold text-ink">{formatDate(user.createdAt)}</span></div></div>
                  <div className="mt-3 flex flex-wrap gap-2"><UserActions user={user} open={open} /></div>
                </Card>
              ))}
            </div>
          </>
        )}
      </Card>

      <Dialog open={action === 'suspend'} onClose={close} title="Suspend account" description={target ? `${target.fullName} will lose access until reactivated.` : undefined} size="sm"
        footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button variant="danger" loading={suspend.isPending} onClick={confirmSuspend}>Suspend account</Button></>}>
        <Field label="Reason" required hint="Saved to the immutable audit log.">
          <Textarea rows={4} placeholder="Explain why this account is being suspended" value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </Dialog>

      <ConfirmDialog open={action === 'reactivate'} onClose={close} onConfirm={() => target && reactivate.mutate({ id: target.id })} loading={reactivate.isPending}
        title="Reactivate account" description={`Restore ${target?.fullName ?? 'this account'} to active status?`} confirmLabel="Reactivate" />

      <ConfirmDialog open={action === 'revoke'} onClose={close} onConfirm={() => target && revoke.mutate({ id: target.id })} loading={revoke.isPending}
        title="Revoke active sessions" description={`Sign out ${target?.fullName ?? 'this user'} from every device. This does not change their account status.`} confirmLabel="Revoke sessions" tone="danger" />

    </div>
  );
}

function UserActions({ user, open }: { user: Target; open: (action: Exclude<Action, null>, user: Target) => void }) {
  return (
    <>
      {user.accountStatus === 'ACTIVE' ? (
        <Button size="sm" variant="outline" onClick={() => open('suspend', user)}><ShieldOff className="h-3.5 w-3.5" />Suspend</Button>
      ) : (
        <Button size="sm" variant="outline" onClick={() => open('reactivate', user)}><RotateCcw className="h-3.5 w-3.5" />Reactivate</Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => open('revoke', user)}><KeyRound className="h-3.5 w-3.5" />Revoke sessions</Button>
    </>
  );
}
