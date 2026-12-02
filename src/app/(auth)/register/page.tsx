'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { CheckCircle2 } from 'lucide-react';
import { AuthShell } from '@/components/layout/auth-shell';
import { Button, Card, Field, Input, useToast } from '@/components/ui';
import { useAuth } from '@/providers/providers';
import { registerSchema } from '@/lib/validations';

type FormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerUser, login } = useAuth();
  const { push } = useToast();
  const [serverError, setServerError] = useState('');
  const [done, setDone] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: '', lastName: '', email: '', phoneNumber: '', password: '', confirmPassword: '', terms: false as unknown as true },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError('');
    const response = await registerUser({ firstName: values.firstName, lastName: values.lastName, email: values.email, phoneNumber: values.phoneNumber, password: values.password });
    if (!response.success) { setServerError(response.message ?? 'Unable to create your account.'); return; }
    const session = await login(values.email, values.password);
    if (!session.success) { setDone(true); return; }
    push({ title: 'Account created', description: 'Your free Starter activation is ready to use.', variant: 'success' });
    router.replace('/dashboard');
  };

  if (done) return <AuthShell title="Account created" subtitle="Sign in to continue setting up your group." footer={<Link href="/login" className="font-bold text-brand-600">Go to sign in</Link>}><Card className="p-5"><CheckCircle2 className="h-8 w-8 text-brand-500" /><p className="mt-3 text-sm text-muted">You can now sign in with your email and password.</p></Card></AuthShell>;

  return (
    <AuthShell title="Create your account" subtitle="Start with one free Starter activation for up to 10 members."
      footer={<>Already have an account? <Link href="/login" className="font-bold text-brand-600 hover:underline">Sign in</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-danger" role="alert">{serverError}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" error={errors.firstName?.message} required><Input autoComplete="given-name" placeholder="Amina" {...register('firstName')} /></Field>
          <Field label="Last name" error={errors.lastName?.message} required><Input autoComplete="family-name" placeholder="Yusuf" {...register('lastName')} /></Field>
        </div>
        <Field label="Email address" error={errors.email?.message} required><Input type="email" autoComplete="email" placeholder="you@example.com" {...register('email')} /></Field>
        <Field label="Phone number" error={errors.phoneNumber?.message} required><Input type="tel" autoComplete="tel" placeholder="+2348012345678" {...register('phoneNumber')} /></Field>
        <Field label="Password" error={errors.password?.message} hint="At least 8 characters with an uppercase letter and a number" required><Input type="password" autoComplete="new-password" placeholder="Create a strong password" {...register('password')} /></Field>
        <Field label="Confirm password" error={errors.confirmPassword?.message} required><Input type="password" autoComplete="new-password" placeholder="Repeat your password" {...register('confirmPassword')} /></Field>
        <label className="flex items-start gap-2.5 text-sm text-muted"><input type="checkbox" className="mt-1 h-4 w-4 accent-brand-500" {...register('terms')} /><span>I agree to the <Link href="/terms" className="font-semibold text-brand-600 hover:underline">Terms and Conditions</Link> and <Link href="/privacy" className="font-semibold text-brand-600 hover:underline">Privacy Policy</Link>.</span></label>
        {errors.terms && <p className="text-xs font-medium text-danger">{errors.terms.message}</p>}
        <Button type="submit" fullWidth size="lg" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthShell>
  );
}
