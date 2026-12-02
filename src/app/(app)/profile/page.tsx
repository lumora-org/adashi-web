'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, ShieldCheck, User } from 'lucide-react';
import { api } from '@/lib/api/client';
import { useAuth } from '@/providers/providers';
import { Button, Card, CardBody, CardHeader, Field, Input, LoadingState, useToast } from '@/components/ui';
import { profileSchema } from '@/lib/validations';
import { formatDate } from '@/lib/utils';
import type { Entitlement, User as UserType } from '@/types';

type ProfileValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const { user, logout, refresh } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [password, setPassword] = useState({ current: '', next: '', confirm: '' });
  const [savingPass, setSavingPass] = useState(false);
  const entitlement = useQuery({ queryKey: ['entitlement'], queryFn: async () => (await api.get<Entitlement>('/entitlements/me')).data });
  const profile = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: { firstName: user?.firstName ?? '', lastName: user?.lastName ?? '', phoneNumber: user?.phoneNumber ?? '' } });

  useEffect(() => { if (user) profile.reset({ firstName: user.firstName, lastName: user.lastName, phoneNumber: user.phoneNumber ?? '' }); }, [user, profile]);

  const saveProfile = async (values: ProfileValues) => {
    const response = await api.patch<UserType>('/users/me', values);
    if (!response.success) { push({ title: 'Unable to update profile', description: response.message, variant: 'error' }); return; }
    queryClient.invalidateQueries({ queryKey: ['auth'] });
    refresh();
    push({ title: 'Profile updated successfully', variant: 'success' });
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.next.length < 8) { push({ title: 'Use at least 8 characters', variant: 'error' }); return; }
    if (password.next !== password.confirm) { push({ title: 'Passwords do not match', variant: 'error' }); return; }
    setSavingPass(true);
    const response = await api.patch('/users/me/password', { newPassword: password.next });
    setSavingPass(false);
    if (!response.success) { push({ title: 'Unable to change password', description: response.message, variant: 'error' }); return; }
    setPassword({ current: '', next: '', confirm: '' });
    push({ title: 'Password changed successfully', variant: 'success' });
  };

  if (!user) return <LoadingState />;

  return (
    <div className="mx-auto max-w-4xl space-y-5 animate-in">
      <div><h1 className="text-2xl font-extrabold tracking-tight text-ink">Settings</h1><p className="mt-1 text-sm text-muted">Manage your account details, security and entitlement.</p></div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card><CardHeader title="Profile" subtitle="Your details are visible to people you interact with in groups." /><CardBody>
            <form onSubmit={profile.handleSubmit(saveProfile)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name" error={profile.formState.errors.firstName?.message} required><Input {...profile.register('firstName')} /></Field>
                <Field label="Last name" error={profile.formState.errors.lastName?.message} required><Input {...profile.register('lastName')} /></Field>
              </div>
              <Field label="Email address" hint="Email cannot be changed from this screen."><Input value={user.email} disabled className="bg-canvas" /></Field>
              <Field label="Phone number" error={profile.formState.errors.phoneNumber?.message} required><Input {...profile.register('phoneNumber')} /></Field>
              <Button type="submit" loading={profile.formState.isSubmitting}>Save changes</Button>
            </form>
          </CardBody></Card>

          <Card><CardHeader title="Security" subtitle="Change your password. Keep your account secure." /><CardBody>
            <form onSubmit={changePassword} className="space-y-4">
              <Field label="New password"><Input type="password" autoComplete="new-password" value={password.next} onChange={(event) => setPassword({ ...password, next: event.target.value })} /></Field>
              <Field label="Confirm new password"><Input type="password" autoComplete="new-password" value={password.confirm} onChange={(event) => setPassword({ ...password, confirm: event.target.value })} /></Field>
              <Button type="submit" loading={savingPass}>Change password</Button>
            </form>
          </CardBody></Card>
        </div>

        <div className="space-y-5">
          <Card><CardHeader title="Account" /><CardBody className="space-y-3 text-sm">
            <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-100 text-brand-700"><User className="h-6 w-6" /></span><div><p className="font-bold text-ink">{user.fullName}</p><p className="text-xs text-muted">{user.email}</p></div></div>
            <div className="flex justify-between"><span className="text-muted">Status</span><span className="font-semibold text-brand-600">{user.accountStatus}</span></div>
            <div className="flex justify-between"><span className="text-muted">Joined</span><span className="font-semibold text-ink">{formatDate(user.createdAt)}</span></div>
          </CardBody></Card>

          <Card><CardHeader title="Free Starter entitlement" /><CardBody>
            <div className="flex items-start gap-3"><ShieldCheck className="h-5 w-5 text-brand-500" /><div><p className="font-bold text-ink">{entitlement.data?.status === 'AVAILABLE' ? 'Available' : entitlement.data?.status === 'RESERVED' ? 'Reserved' : 'Used'}</p><p className="mt-1 text-sm text-muted">{entitlement.data?.status === 'AVAILABLE' ? 'You can activate one Starter group (up to 10 members) for free.' : entitlement.data?.status === 'USED' ? `Used ${entitlement.data.usedAt ? formatDate(entitlement.data.usedAt) : ''}. It cannot be restored.` : 'Reserved for an activation in progress.'}</p></div></div>
          </CardBody></Card>

          <Card className="p-5"><Button variant="danger" fullWidth onClick={async () => { await logout(); router.replace('/login'); }}><LogOut className="h-4 w-4" />Sign out</Button></Card>
        </div>
      </div>
    </div>
  );
}
