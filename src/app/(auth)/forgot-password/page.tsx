'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { CheckCircle2 } from 'lucide-react';
import { AuthShell } from '@/components/layout/auth-shell';
import { Button, Field, Input } from '@/components/ui';
import { api } from '@/lib/api/client';
import { forgotPasswordSchema } from '@/lib/validations';

type FormValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } });
  const onSubmit = async (values: FormValues) => { await api.post('/auth/forgot-password', { email: values.email }); setSent(true); };

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we'll send instructions if an account exists."
      footer={<Link href="/login" className="font-bold text-brand-600 hover:underline">Back to sign in</Link>}>
      {sent ? <div className="rounded-xl bg-brand-50 p-5 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-brand-600" /><p className="mt-3 font-bold text-ink">Check your email</p><p className="mt-1.5 text-sm text-muted">If an account exists, a reset link is on its way.</p></div> : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Field label="Email address" error={errors.email?.message} required><Input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} /></Field>
          <Button type="submit" fullWidth size="lg" loading={isSubmitting}>Send reset link</Button>
        </form>
      )}
    </AuthShell>
  );
}
