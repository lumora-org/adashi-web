'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, Plus, Users, Wallet } from 'lucide-react';
import { api } from '@/lib/api/client';
import {
  Avatar, Badge, Button, Card, CardBody, CardHeader, Dialog, EmptyState,
  Field, Input, LoadingState, useToast,
} from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Group, GroupRole, MembershipStatus, ParticipationStatus } from '@/types';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';

interface MemberRow {
  id: string;
  userId: string;
  name: string;
  email?: string;
  phoneNumber?: string;
  role: GroupRole;
  status: MembershipStatus;
  participationStatus: ParticipationStatus;
  joinedAt: string;
  totalVerifiedContributions: string;
  payoutPosition?: number;
}

const MEMBERSHIP_LABEL: Record<MembershipStatus, string> = {
  INVITED: 'Invited',
  PENDING: 'Pending',
  ACTIVE: 'Active',
  WITHDRAWAL_PENDING: 'Withdrawal pending',
  WITHDRAWN: 'Withdrawn',
  REMOVED: 'Removed',
};

const MEMBERSHIP_TONE: Record<MembershipStatus, BadgeTone> = {
  INVITED: 'warning',
  PENDING: 'warning',
  ACTIVE: 'success',
  WITHDRAWAL_PENDING: 'warning',
  WITHDRAWN: 'neutral',
  REMOVED: 'danger',
};

const PARTICIPATION_LABEL: Record<ParticipationStatus, string> = {
  ACTIVE: 'Participating',
  WITHDRAWAL_PENDING: 'Withdrawal pending',
  WITHDRAWN: 'Withdrawn',
  EXCLUDED: 'Excluded',
};

export default function MembersPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [form, setForm] = useState({ email: '', phoneNumber: '', firstName: '', lastName: '' });
  const [formError, setFormError] = useState('');

  const group = useQuery({
    queryKey: ['group', groupId],
    queryFn: async () => (await api.get<Group>(`/groups/${groupId}`)).data,
  });
  const members = useQuery({
    queryKey: ['members', groupId],
    queryFn: async () => (await api.get<MemberRow[]>(`/groups/${groupId}/members`)).data ?? [],
  });

  const invite = useMutation({
    mutationFn: async () => {
      const response = await api.post(`/groups/${groupId}/members/invite`, {
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
      });
      if (!response.success) throw new Error(response.message ?? 'Unable to send the invitation.');
      return response.data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['members', groupId] }),
        queryClient.invalidateQueries({ queryKey: ['group', groupId] }),
        queryClient.invalidateQueries({ queryKey: ['rounds', groupId] }),
      ]);
      setInviteOpen(false);
      setForm({ email: '', phoneNumber: '', firstName: '', lastName: '' });
      setFormError('');
      push({ title: 'Invitation sent', description: 'The member list has been updated.', variant: 'success' });
    },
    onError: (error) => push({ title: 'Unable to invite member', description: error.message, variant: 'error' }),
  });

  const closeInvite = () => {
    setInviteOpen(false);
    setFormError('');
  };

  const submitInvite = () => {
    if (!form.email.trim() && !form.phoneNumber.trim()) {
      setFormError('Enter an email address or a phone number.');
      return;
    }
    setFormError('');
    invite.mutate();
  };

  if (group.isLoading || members.isLoading) return <LoadingState />;
  if (!group.data) return <EmptyState title="Group not found" />;

  const isOrganiser = group.data.myRole === 'ORGANISER';

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-ink">Members</h2>
          <p className="mt-1 text-sm text-muted">{members.data?.length ?? 0} people in this group · {group.data.memberCount} of {group.data.memberLimit} member slots used</p>
        </div>
        {isOrganiser && (
          <Button size="sm" onClick={() => setInviteOpen(true)}><Plus className="h-4 w-4" />Invite member</Button>
        )}
      </div>

      <p className="flex items-start gap-2 rounded-xl bg-canvas p-3 text-xs leading-relaxed text-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
        Organiser can only invite; verified records cannot be edited. Members manage their own participation through withdrawal requests, and verified contributions stay as recorded by the organiser.
      </p>

      {members.data?.length ? (
        <div className="space-y-3">
          {members.data.map((member) => (
            <Card key={member.id} className="p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <Avatar name={member.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-bold text-ink">{member.name}</p>
                    <Badge tone={member.role === 'ORGANISER' ? 'brand' : 'neutral'}>{member.role === 'ORGANISER' ? 'Organiser' : 'Member'}</Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted">{member.email || member.phoneNumber || 'No contact details shared'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge tone={MEMBERSHIP_TONE[member.status]}>{MEMBERSHIP_LABEL[member.status]}</Badge>
                    {member.participationStatus && member.participationStatus !== 'ACTIVE' && (
                      <Badge tone="warning">{PARTICIPATION_LABEL[member.participationStatus] ?? member.participationStatus}</Badge>
                    )}
                    <span className="text-xs text-muted">Joined {formatDate(member.joinedAt)}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs text-muted">Payout position</p>
                  <p className="mt-0.5 font-bold text-ink">{member.payoutPosition ? `#${member.payoutPosition}` : '—'}</p>
                  <p className="mt-3 flex items-center justify-end gap-1 text-xs text-muted"><Wallet className="h-3.5 w-3.5" />Verified</p>
                  <p className="tabular mt-0.5 font-bold text-brand-700">{formatCurrency(member.totalVerifiedContributions ?? '0')}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card><EmptyState title="No members yet" description="Invite people to this group using an email address or phone number." icon={<Users className="h-6 w-6" />} /></Card>
      )}

      <Dialog
        open={inviteOpen}
        onClose={closeInvite}
        title="Invite member"
        description="Add someone to this group by email or phone number."
        footer={<>
          <Button variant="outline" onClick={closeInvite}>Cancel</Button>
          <Button loading={invite.isPending} onClick={submitInvite}>Send invitation</Button>
        </>}
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email address" hint="Provide an email or a phone number.">
              <Input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} placeholder="name@example.com" />
            </Field>
            <Field label="Phone number">
              <Input value={form.phoneNumber} onChange={(event) => setForm((current) => ({ ...current, phoneNumber: event.target.value }))} placeholder="+234 800 000 0000" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name"><Input value={form.firstName} onChange={(event) => setForm((current) => ({ ...current, firstName: event.target.value }))} placeholder="Ada" /></Field>
            <Field label="Last name"><Input value={form.lastName} onChange={(event) => setForm((current) => ({ ...current, lastName: event.target.value }))} placeholder="Okafor" /></Field>
          </div>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-danger">{formError}</p>}
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0" />Only the organiser can send invitations. Verified contribution records cannot be edited after verification.</p>
        </div>
      </Dialog>
    </div>
  );
}
