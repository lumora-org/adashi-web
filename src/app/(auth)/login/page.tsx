'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { AuthShell } from '@/components/layout/auth-shell';
import { Button, Field, Input, useToast } from '@/components/ui';
import { useAuth } from '@/providers/providers';
import { loginSchema } from '@/lib/validations';
import { isMockMode } from '@/lib/api/client';

type FormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  return <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading sign in…</div>}><LoginForm /></Suspense>;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') ?? '/dashboard';
  const { login } = useAuth();
  const { push } = useToast();
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values: FormValues) => {
    setServerError('');
    const response = await login(values.email, values.password);
    if (!response.success) { setServerError(response.message ?? 'Unable to sign in.'); return; }
    push({ title: 'Welcome back', description: 'You are signed in.', variant: 'success' });
    router.replace(values.email.startsWith('admin') ? '/admin' : next);
  };

  const fill = (email: string, password: string) => { setValue('email', email); setValue('password', password); setServerError(''); };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to manage your groups, contributions and payouts."
      footer={<>New to Adashi? <Link href="/register" className="font-bold text-brand-600 hover:underline">Create an account</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-danger" role="alert">{serverError}</p>}
        <Field label="Email address" error={errors.email?.message} required><Input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} /></Field>
        <Field label="Password" error={errors.password?.message} required><Input type="password" autoComplete="current-password" placeholder="Your password" {...register('password')} /></Field>
        <div className="text-right"><Link href="/forgot-password" className="text-sm font-semibold text-brand-600 hover:underline">Forgot password?</Link></div>
        <Button type="submit" fullWidth size="lg" loading={isSubmitting}>Sign in</Button>
      </form>
      {isMockMode && (
        <div className="mt-7 rounded-xl border border-line bg-canvas p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">Demo accounts</p>
          <p className="mt-1.5 text-xs text-muted">Click to fill the sign-in form. Password is pre-filled.</p>
          <div className="mt-3 grid gap-2">
            <button type="button" onClick={() => fill('amina@example.com', 'Password123!')} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-sm hover:ring-1 hover:ring-brand-500"><span><strong className="block text-ink">Amina Yusuf</strong><span className="text-xs text-muted">Organiser + member</span></span><span className="text-xs font-semibold text-brand-600">Use</span></button>
            <button type="button" onClick={() => fill('musa@example.com', 'Password123!')} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-sm hover:ring-1 hover:ring-brand-500"><span><strong className="block text-ink">Musa Lawal</strong><span className="text-xs text-muted">Member + free entitlement</span></span><span className="text-xs font-semibold text-brand-600">Use</span></button>
            <button type="button" onClick={() => fill('admin@adashi.com', 'Admin123!')} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-sm hover:ring-1 hover:ring-brand-500"><span><strong className="block text-ink">Super Admin</strong><span className="text-xs text-muted">Platform administration</span></span><span className="text-xs font-semibold text-brand-600">Use</span></button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
