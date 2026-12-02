'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, KeyRound, Plus, ShieldOff, ShieldCheck, UserPlus } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Avatar, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, Dialog, EmptyState, Field, Input, LoadingState, Select, useToast } from '@/components/ui';
import { PLATFORM_PERMISSIONS, ROLE_PERMISSIONS } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import type { AdminUserView } from '@/types';

const invitableRoles = Object.keys(ROLE_PERMISSIONS).filter((role) => role !== 'SUPER_ADMIN');
const statusTone = (status: string) => status === 'ACTIVE' ? 'success' as const : status === 'SUSPENDED' ? 'danger' as const : 'neutral' as const;

export default function AdminAdministratorsPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const admins = useQuery({ queryKey: ['admin', 'administrators'], queryFn: async () => (await api.get<AdminUserView[]>('/admin/administrators')).data ?? [] });
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [email, setEmail] = React.useState('');
  const [fullName, setFullName] = React.useState('');
  const [platformRole, setPlatformRole] = React.useState(invitableRoles[0] ?? 'PLATFORM_SUPPORT');
  const [permissions, setPermissions] = React.useState<string[]>([]);
  const [target, setTarget] = React.useState<AdminUserView | null>(null);
  const [confirm, setConfirm] = React.useState<'suspend' | 'revoke' | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'administrators'] });
  const invite = useMutation({
    mutationFn: (body: { email: string; fullName: string; platformRole: string; permissions: string[] }) => api.post('/admin/administrators/invitations', body),
    onSuccess: (response) => { refresh(); closeInvite(); push({ title: 'Invitation sent', description: response.message ?? 'The administrator account was created.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to invite administrator', description: 'Only a Super Admin can send invitations.', variant: 'error' }),
  });
  const suspend = useMutation({
    mutationFn: ({ id }: { id: string }) => api.post(`/admin/administrators/${id}/suspend`),
    onSuccess: (response) => { refresh(); closeConfirm(); push({ title: 'Administrator suspended', description: response.message ?? 'Access has been paused.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to suspend administrator', description: 'Check your permissions and try again.', variant: 'error' }),
  });
  const revoke = useMutation({
    mutationFn: ({ id }: { id: string }) => api.post(`/admin/administrators/${id}/revoke-sessions`),
    onSuccess: (response) => { closeConfirm(); push({ title: 'Sessions revoked', description: response.message ?? 'All active sessions were ended.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to revoke sessions', description: 'Check your permissions and try again.', variant: 'error' }),
  });

  function closeInvite() { setInviteOpen(false); setEmail(''); setFullName(''); setPermissions([]); }
  function closeConfirm() { setConfirm(null); setTarget(null); }
  function togglePermission(permission: string) {
    setPermissions((current) => current.includes(permission) ? current.filter((item) => item !== permission) : [...current, permission]);
  }
  function submitInvite() {
    if (!email.trim() || !fullName.trim()) { push({ title: 'Details required', description: 'Enter a name and email address.', variant: 'error' }); return; }
    invite.mutate({ email: email.trim(), fullName: fullName.trim(), platformRole, permissions });
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600">Admin portal · Access</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Administrators</h1>
          <p className="mt-1 text-sm text-muted">Invite platform staff and manage their access with an audit trail.</p>
        </div>
        <Button onClick={() => setInviteOpen(true)}><UserPlus className="h-4 w-4" />Invite administrator</Button>
      </div>

      <Card className="flex items-start gap-3 border-info/30 bg-blue-50 p-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" />
        <p className="text-sm text-ink"><strong>Administrators cannot grant themselves permissions.</strong> Invitations and permission changes require a Super Admin and are written to the immutable audit log.</p>
      </Card>

      <Card>
        <CardHeader title="Platform team" subtitle={`${admins.data?.length ?? 0} administrator accounts`} />
        {admins.isLoading ? <LoadingState label="Loading administrators…" /> : admins.data?.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Administrator</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Joined</th><th className="px-5 py-3 text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {admins.data.map((admin) => (
                    <tr key={admin.id} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="px-5 py-3"><div className="flex items-center gap-3"><Avatar name={admin.fullName} size="sm" /><div className="min-w-0"><p className="truncate font-semibold text-ink">{admin.fullName}</p><p className="truncate text-xs text-muted">{admin.email}</p></div></div></td>
                      <td className="px-5 py-3"><Badge tone={admin.platformRole === 'SUPER_ADMIN' ? 'brand' : 'info'}>{admin.platformRole.replace(/_/g, ' ').toLowerCase()}</Badge></td>
                      <td className="px-5 py-3"><Badge tone={statusTone(admin.accountStatus)}>{admin.accountStatus.toLowerCase()}</Badge></td>
                      <td className="px-5 py-3 text-xs text-muted">{formatDate(admin.createdAt)}</td>
                      <td className="px-5 py-3"><div className="flex justify-end gap-1.5"><AdminActions admin={admin} onSuspend={() => { setTarget(admin); setConfirm('suspend'); }} onRevoke={() => { setTarget(admin); setConfirm('revoke'); }} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {admins.data.map((admin) => (
                <Card key={admin.id} className="p-4">
                  <div className="flex items-start gap-3"><Avatar name={admin.fullName} size="sm" /><div className="min-w-0 flex-1"><p className="truncate font-bold text-ink">{admin.fullName}</p><p className="truncate text-xs text-muted">{admin.email}</p></div><Badge tone={statusTone(admin.accountStatus)}>{admin.accountStatus.toLowerCase()}</Badge></div>
                  <div className="mt-3 flex items-center justify-between text-xs"><Badge tone={admin.platformRole === 'SUPER_ADMIN' ? 'brand' : 'info'}>{admin.platformRole.replace(/_/g, ' ').toLowerCase()}</Badge><span className="text-muted">Joined {formatDate(admin.createdAt)}</span></div>
                  <div className="mt-3 flex flex-wrap gap-2"><AdminActions admin={admin} onSuspend={() => { setTarget(admin); setConfirm('suspend'); }} onRevoke={() => { setTarget(admin); setConfirm('revoke'); }} /></div>
                </Card>
              ))}
            </div>
          </>
        ) : <EmptyState title="No administrators" description="Invite a team member to get started." icon={<ShieldCheck className="h-6 w-6" />} />}
      </Card>

      <Card>
        <CardHeader title="Role permissions" subtitle="Default permissions granted by each platform role" />
        <CardBody className="space-y-3">
          {Object.entries(ROLE_PERMISSIONS).map(([role, perms]) => (
            <details key={role} className="rounded-xl border border-line px-4 py-3">
              <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-bold text-ink"><span>{role.replace(/_/g, ' ').toLowerCase()}</span><span className="text-xs font-medium text-muted">{perms.length} permissions</span></summary>
              <div className="mt-3 flex flex-wrap gap-1.5">{perms.map((permission) => <Badge key={permission} tone="neutral">{permission}</Badge>)}</div>
            </details>
          ))}
        </CardBody>
      </Card>

      <Dialog open={inviteOpen} onClose={closeInvite} title="Invite administrator" description="The invitee receives the selected role and permissions." size="lg"
        footer={<><Button variant="outline" onClick={closeInvite}>Cancel</Button><Button loading={invite.isPending} onClick={submitInvite}><Plus className="h-4 w-4" />Send invitation</Button></>}>
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required><Input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="e.g. Grace Support" /></Field>
            <Field label="Email address" required><Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@adashi.com" /></Field>
          </div>
          <Field label="Platform role" required><Select value={platformRole} onChange={(event) => setPlatformRole(event.target.value)}>{invitableRoles.map((role) => <option key={role} value={role}>{role.replace(/_/g, ' ').toLowerCase()}</option>)}</Select></Field>
          <div>
            <p className="text-sm font-semibold text-ink">Permissions</p>
            <p className="mt-0.5 text-xs text-muted">Choose from the platform permission set. Role defaults are shown above for reference.</p>
            <div className="mt-3 grid max-h-56 gap-1.5 overflow-y-auto rounded-xl border border-line bg-canvas p-3 sm:grid-cols-2">
              {PLATFORM_PERMISSIONS.map((permission) => (
                <label key={permission} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink hover:bg-white">
                  <input type="checkbox" checked={permissions.includes(permission)} onChange={() => togglePermission(permission)} className="h-4 w-4 accent-brand-500" />
                  <span className="font-mono text-xs">{permission}</span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">{permissions.length} permission{permissions.length === 1 ? '' : 's'} selected</p>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog open={confirm === 'suspend'} onClose={closeConfirm} onConfirm={() => target && suspend.mutate({ id: target.id })} loading={suspend.isPending}
        title="Suspend administrator" description={`Pause ${target?.fullName ?? 'this administrator'}? Their active sessions remain until separately revoked.`} confirmLabel="Suspend" tone="danger" />
      <ConfirmDialog open={confirm === 'revoke'} onClose={closeConfirm} onConfirm={() => target && revoke.mutate({ id: target.id })} loading={revoke.isPending}
        title="Revoke admin sessions" description={`Sign out ${target?.fullName ?? 'this administrator'} from every device.`} confirmLabel="Revoke sessions" tone="danger" />
    </div>
  );
}

function AdminActions({ admin, onSuspend, onRevoke }: { admin: AdminUserView; onSuspend: () => void; onRevoke: () => void }) {
  if (admin.platformRole === 'SUPER_ADMIN') return <Badge tone="brand">Owner</Badge>;
  return (
    <>
      {admin.accountStatus === 'ACTIVE' ? (
        <Button size="sm" variant="outline" onClick={onSuspend}><ShieldOff className="h-3.5 w-3.5" />Suspend</Button>
      ) : <Badge tone="danger">Suspended</Badge>}
      <Button size="sm" variant="ghost" onClick={onRevoke}><KeyRound className="h-3.5 w-3.5" />Revoke sessions</Button>
    </>
  );
}
