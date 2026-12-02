'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { AuthShell } from '@/components/layout/auth-shell';
import { Button, Field, Input, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { resetPasswordSchema } from '@/lib/validations';

type FormValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordPage() {
  return <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading…</div>}><ResetForm /></Suspense>;
}

function ResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { push } = useToast();
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(resetPasswordSchema), defaultValues: { token: searchParams.get('token') ?? '', newPassword: '', confirmPassword: '' } });
  const onSubmit = async (values: FormValues) => {
    const response = await api.post('/auth/reset-password', { token: values.token, newPassword: values.newPassword });
    if (!response.success) { setServerError(response.message ?? 'Unable to reset password.'); return; }
    push({ title: 'Password updated', description: 'Please sign in with your new password.', variant: 'success' });
    router.replace('/login');
  };
  return (
    <AuthShell title="Choose a new password" subtitle="Use at least 8 characters with an uppercase letter and a number."
      footer={<Link href="/login" className="font-bold text-brand-600 hover:underline">Back to sign in</Link>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && <p className="rounded-xl bg-red-50 p-3 text-sm text-danger">{serverError}</p>}
        <input type="hidden" {...register('token')} />
        <Field label="New password" error={errors.newPassword?.message} required><Input type="password" autoComplete="new-password" {...register('newPassword')} /></Field>
        <Field label="Confirm new password" error={errors.confirmPassword?.message} required><Input type="password" autoComplete="new-password" {...register('confirmPassword')} /></Field>
        <Button type="submit" fullWidth size="lg" loading={isSubmitting}>Reset password</Button>
      </form>
    </AuthShell>
  );
}
