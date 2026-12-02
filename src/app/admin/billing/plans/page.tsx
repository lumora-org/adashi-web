'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, Pencil, Plus, Receipt } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardHeader, Dialog, EmptyState, Field, Input, LoadingState, Select, useToast } from '@/components/ui';
import { formatCurrency } from '@/lib/utils';
import type { Plan } from '@/types';

export default function AdminPlansPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const plans = useQuery({ queryKey: ['admin', 'plans'], queryFn: async () => (await api.get<Plan[]>('/admin/plans')).data ?? [] });
  const [mode, setMode] = React.useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = React.useState<Plan | null>(null);
  const [name, setName] = React.useState('');
  const [code, setCode] = React.useState('');
  const [memberLimit, setMemberLimit] = React.useState('10');
  const [price, setPrice] = React.useState('0.00');
  const [isActive, setIsActive] = React.useState(true);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] });
  const create = useMutation({
    mutationFn: (body: { name: string; code: string; memberLimit: number; price: string }) => api.post<Plan>('/admin/plans', body),
    onSuccess: (response) => { refresh(); close(); push({ title: 'Plan created', description: response.message ?? 'The plan is now available.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to create plan', description: 'Check the details and your permissions.', variant: 'error' }),
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: { price: string; memberLimit: number; isActive: boolean } }) => api.patch<Plan>(`/admin/plans/${id}`, body),
    onSuccess: (response) => { refresh(); close(); push({ title: 'Plan updated', description: response.message ?? 'Historical purchases are unchanged.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to update plan', description: 'Check the details and your permissions.', variant: 'error' }),
  });

  function close() { setMode(null); setSelected(null); }
  function openCreate() {
    setName(''); setCode(''); setMemberLimit('10'); setPrice('0.00'); setIsActive(true); setSelected(null); setMode('create');
  }
  function openEdit(plan: Plan) {
    setName(plan.name); setCode(plan.code); setMemberLimit(String(plan.memberLimit)); setPrice(plan.price); setIsActive(plan.isActive); setSelected(plan); setMode('edit');
  }
  function submit() {
    if (!name.trim() || !code.trim()) { push({ title: 'Name and code required', description: 'Both fields are needed for a new plan.', variant: 'error' }); return; }
    const limit = Number(memberLimit);
    const amount = Number(price);
    if (!Number.isFinite(limit) || limit < 1) { push({ title: 'Invalid member limit', description: 'Enter a whole number greater than zero.', variant: 'error' }); return; }
    if (!Number.isFinite(amount) || amount < 0) { push({ title: 'Invalid price', description: 'Enter a valid non-negative price.', variant: 'error' }); return; }
    if (mode === 'create') create.mutate({ name: name.trim(), code: code.trim().toUpperCase(), memberLimit: Math.trunc(limit), price: amount.toFixed(2) });
    else if (selected) update.mutate({ id: selected.id, body: { price: amount.toFixed(2), memberLimit: Math.trunc(limit), isActive } });
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600">Admin portal · Billing</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Plans</h1>
          <p className="mt-1 text-sm text-muted">Manage the one-time plans available to organisers.</p>
        </div>
        <Button onClick={openCreate}><Plus className="h-4 w-4" />New plan</Button>
      </div>

      <Card className="flex items-start gap-3 border-info/30 bg-blue-50 p-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" />
        <p className="text-sm text-ink"><strong>Price changes never rewrite history.</strong> Editing a plan price or limit affects future purchases only — every recorded purchase keeps its original amount.</p>
      </Card>

      <Card>
        <CardHeader title="Plan catalogue" subtitle={`${plans.data?.length ?? 0} plans`} />
        {plans.isLoading ? <LoadingState label="Loading plans…" /> : plans.data?.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Plan</th><th className="px-5 py-3">Code</th><th className="px-5 py-3">Member limit</th><th className="px-5 py-3">Price</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {plans.data.map((plan) => (
                    <tr key={plan.id} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="px-5 py-3"><p className="font-semibold text-ink">{plan.name}</p><p className="text-xs text-muted">{plan.description || '—'}</p></td>
                      <td className="px-5 py-3 font-mono text-xs text-muted">{plan.code}</td>
                      <td className="tabular px-5 py-3 text-ink">{plan.memberLimit}</td>
                      <td className="tabular px-5 py-3 font-semibold text-ink">{formatCurrency(plan.price)}</td>
                      <td className="px-5 py-3"><Badge tone={plan.isActive ? 'success' : 'neutral'}>{plan.isActive ? 'Active' : 'Inactive'}</Badge></td>
                      <td className="px-5 py-3 text-right"><Button size="sm" variant="outline" onClick={() => openEdit(plan)}><Pencil className="h-3.5 w-3.5" />Edit</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {plans.data.map((plan) => (
                <Card key={plan.id} className="p-4">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-bold text-ink">{plan.name}</p><p className="font-mono text-xs text-muted">{plan.code}</p></div><Badge tone={plan.isActive ? 'success' : 'neutral'}>{plan.isActive ? 'Active' : 'Inactive'}</Badge></div>
                  <div className="mt-3 flex items-center justify-between text-sm"><span className="text-muted">{plan.memberLimit} members</span><span className="tabular font-bold text-ink">{formatCurrency(plan.price)}</span></div>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => openEdit(plan)}><Pencil className="h-3.5 w-3.5" />Edit plan</Button>
                </Card>
              ))}
            </div>
          </>
        ) : <EmptyState title="No plans found" description="Create the first plan to get started." icon={<Receipt className="h-6 w-6" />} />}
      </Card>

      <Dialog open={mode !== null} onClose={close} title={mode === 'create' ? 'Create a plan' : 'Edit plan'} description={mode === 'create' ? 'Plans are one-time purchases for organisers.' : `Updating ${selected?.name ?? 'plan'} — future purchases only.`} size="sm"
        footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button loading={create.isPending || update.isPending} onClick={submit}>{mode === 'create' ? 'Create plan' : 'Save changes'}</Button></>}>
        <div className="space-y-4">
          {mode === 'create' ? (
            <>
              <Field label="Name" required><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Growth" /></Field>
              <Field label="Code" required><Input value={code} onChange={(event) => setCode(event.target.value)} placeholder="e.g. GROWTH" /></Field>
            </>
          ) : (
            <div className="rounded-xl bg-canvas p-3 text-sm"><p className="font-bold text-ink">{selected?.name}</p><p className="font-mono text-xs text-muted">{selected?.code}</p></div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Member limit" required><Input type="number" min={1} value={memberLimit} onChange={(event) => setMemberLimit(event.target.value)} /></Field>
            <Field label="Price (NGN)" required><Input type="number" min={0} step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} /></Field>
          </div>
          {mode === 'edit' && (
            <Field label="Availability"><Select value={isActive ? 'true' : 'false'} onChange={(event) => setIsActive(event.target.value === 'true')}><option value="true">Active — available to organisers</option><option value="false">Inactive — hidden from purchase</option></Select></Field>
          )}
        </div>
      </Dialog>
    </div>
  );
}
