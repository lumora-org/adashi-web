'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import { useAuth } from '@/providers/providers';
import { Button, Card, Field, Input, useToast } from '@/components/ui';
import { Logo } from '@/components/layout/app-shell';

const demoAccounts = [
  { email: 'admin@adashi.com', password: 'Admin123!', label: 'Super Admin' },
  { email: 'support@adashi.com', password: 'Password123!', label: 'Platform Support' },
  { email: 'finance@adashi.com', password: 'Password123!', label: 'Platform Finance' },
];

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, logout } = useAuth();
  const { push } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const loginMutation = useMutation({
    mutationFn: (values: { email: string; password: string }) => login(values.email, values.password),
  });

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) { setError('Enter your email address and password.'); return; }
    try {
      const response = await loginMutation.mutateAsync({ email: email.trim(), password });
      if (!response.success) { setError(response.message ?? 'Unable to sign in.'); return; }
      const role = response.data?.user?.platformRole;
      if (!role || role === 'USER') {
        await logout();
        setError('This account does not have access to the admin portal.');
        push({ title: 'Admin access required', description: 'Sign in with a platform administrator account.', variant: 'error' });
        return;
      }
      push({ title: 'Welcome back', description: 'You are signed in to the admin portal.', variant: 'success' });
      router.replace('/admin');
    } catch {
      setError('Unable to sign in. Check your credentials and try again.');
    }
  };

  const fill = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="h-12 w-12 rounded-2xl shadow-lg" />
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-ink">Adashi</p>
          <p className="text-sm text-muted">Platform administration</p>
        </div>

        <Card className="p-6 sm:p-8">
          <h1 className="text-xl font-extrabold text-ink">Admin sign in</h1>
          <p className="mt-1 text-sm text-muted">Use a platform administrator account to continue.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-danger" role="alert">{error}</p>}
            <Field label="Email address" required>
              <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted" /><Input type="email" autoComplete="email" placeholder="admin@adashi.com" className="pl-10" value={email} onChange={(event) => setEmail(event.target.value)} /></div>
            </Field>
            <Field label="Password" required>
              <div className="relative"><LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted" /><Input type="password" autoComplete="current-password" placeholder="Your password" className="pl-10" value={password} onChange={(event) => setPassword(event.target.value)} /></div>
            </Field>
            <Button type="submit" fullWidth size="lg" loading={loginMutation.isPending}>Sign in <ArrowRight className="h-4 w-4" /></Button>
          </form>

          <div className="mt-7 rounded-xl border border-line bg-canvas p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Demo administrator accounts</p>
            <p className="mt-1 text-xs text-muted">Tap an account to fill the form.</p>
            <div className="mt-3 space-y-2">
              {demoAccounts.map((account) => (
                <button key={account.email} type="button" onClick={() => fill(account.email, account.password)} className="flex w-full items-center justify-between gap-3 rounded-lg bg-white px-3 py-2.5 text-left hover:ring-1 hover:ring-brand-500">
                  <span className="min-w-0"><strong className="block truncate text-sm text-ink">{account.label}</strong><span className="block truncate text-xs text-muted">{account.email} · {account.password}</span></span>
                  <span className="shrink-0 text-xs font-bold text-brand-600">Use</span>
                </button>
              ))}
            </div>
          </div>
        </Card>
        <p className="mt-6 text-center text-xs text-muted">Adashi records activity — it never holds group money.</p>
      </div>
    </div>
  );
}
