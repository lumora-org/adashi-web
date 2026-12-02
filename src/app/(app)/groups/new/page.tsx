'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, Gift, Info } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, Field, Input, Select, Stepper, Textarea, useToast } from '@/components/ui';
import { COLLECTION_METHODS, FREQUENCIES, GROUP_TYPES, PLANS } from '@/lib/constants';
import { groupSchema } from '@/lib/validations';
import { formatCurrency } from '@/lib/utils';
import type { Entitlement, Group, Plan } from '@/types';

type FormValues = z.infer<typeof groupSchema>;
const steps = ['Basic information', 'Contribution rules', 'Payment collection', 'Members', 'Plan & activation'];

export default function NewGroupPage() {
  const router = useRouter();
  const { push } = useToast();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const entitlement = useQuery({ queryKey: ['entitlement'], queryFn: async () => (await api.get<Entitlement>('/entitlements/me')).data });
  const plans = useQuery({ queryKey: ['plans'], queryFn: async () => (await api.get<Plan[]>('/plans')).data ?? [] });

  const { register, watch, setValue, handleSubmit, trigger, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: '', description: '', groupType: 'ROTATIONAL', collectionMethod: 'ORGANISER',
      contributionAmount: '20000.00', contributionFrequency: 'MONTHLY', startDate: new Date().toISOString().slice(0, 10),
      targetAmount: '1000000.00', targetDeadline: '', allowVariableContributions: true,
      memberLimit: 10, activation: entitlement.data?.status === 'AVAILABLE' ? 'FREE' : 'PURCHASE', planId: 'plan-standard', beneficiaryOrder: [],
    },
  });
  const values = watch();
  const freeAvailable = entitlement.data?.status === 'AVAILABLE';

  const next = async () => {
    const fields: (keyof FormValues)[][] = [['name', 'description', 'groupType'], ['contributionAmount', 'contributionFrequency', 'startDate', 'targetAmount'], ['collectionMethod'], ['memberLimit'], ['activation', 'planId']];
    const valid = await trigger(fields[step] as never);
    if (valid) setStep((current) => Math.min(steps.length - 1, current + 1));
  };

  const onSubmit = async (form: FormValues) => {
    setError(''); setSubmitting(true);
    const response = await api.post<Group>('/groups', { ...form, memberLimit: Number(form.memberLimit) });
    setSubmitting(false);
    if (!response.success) { setError(response.message ?? 'Unable to create the group.'); return; }
    push({ title: 'Group created', description: form.activation === 'FREE' ? 'Your free Starter round is active.' : 'Report your payment to activate the round.', variant: 'success' });
    router.push(`/groups/${response.data.id}`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 animate-in">
      <Link href="/groups" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-brand-600"><ArrowLeft className="h-4 w-4" />Back to groups</Link>
      <div><h1 className="text-2xl font-extrabold tracking-tight text-ink">Create a new group</h1><p className="mt-1 text-sm text-muted">Set up your group in five short steps. The round only activates after eligibility or payment is confirmed.</p></div>
      <Card className="p-5"><Stepper steps={steps} current={step} /></Card>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Card>
          {step === 0 && <>
            <CardHeader title="Basic information" subtitle="Give your group a name and choose how it works." />
            <CardBody className="space-y-4">
              <Field label="Group name" error={errors.name?.message} required><Input placeholder="Unity Community Adashi" {...register('name')} /></Field>
              <Field label="Description" hint="Optional — tell members what this group is for."><Textarea rows={3} placeholder="Monthly savings for our community" {...register('description')} /></Field>
              <div><p className="mb-2 text-sm font-semibold text-ink">Adashi type</p><div className="grid gap-3 sm:grid-cols-2">{GROUP_TYPES.map((type) => <button type="button" key={type.value} onClick={() => setValue('groupType', type.value)} className={`rounded-xl border p-4 text-left transition ${values.groupType === type.value ? 'border-brand-500 bg-brand-50' : 'border-line hover:border-brand-200'}`}><p className="font-bold text-ink">{type.label}</p><p className="mt-1 text-xs leading-relaxed text-muted">{type.description}</p></button>)}</div></div>
            </CardBody>
          </>}

          {step === 1 && <>
            <CardHeader title="Contribution rules" subtitle={values.groupType === 'ROTATIONAL' ? 'Set the schedule and amount each member contributes.' : 'Set the shared savings target and contribution rules.'} />
            <CardBody className="space-y-4">
              {values.groupType === 'ROTATIONAL' ? <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Contribution amount (₦)" error={errors.contributionAmount?.message} required><Input inputMode="decimal" {...register('contributionAmount')} /></Field>
                  <Field label="Frequency" error={errors.contributionFrequency?.message} required><Select {...register('contributionFrequency')}>{FREQUENCIES.map((frequency) => <option key={frequency.value} value={frequency.value}>{frequency.label}</option>)}</Select></Field>
                </div>
                <Field label="Start date" required><Input type="date" {...register('startDate')} /></Field>
                <div className="rounded-xl bg-canvas p-4 text-sm text-muted"><strong className="text-ink">Beneficiary order</strong> — you can set the order before the round starts in the group’s Cycles tab. Changes are recorded in the audit history.</div>
              </> : <>
                <Field label="Savings target (₦)" error={errors.targetAmount?.message} required><Input inputMode="decimal" {...register('targetAmount')} /></Field>
                <Field label="Target deadline" hint="Optional"><Input type="date" {...register('targetDeadline')} /></Field>
                <label className="flex items-center gap-3 rounded-xl border border-line p-4 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-500" {...register('allowVariableContributions')} /><span><strong className="block text-ink">Allow different contribution amounts</strong><span className="text-muted">Distribution is always equal among eligible members when the target is reached.</span></span></label>
              </>}
            </CardBody>
          </>}

          {step === 2 && <>
            <CardHeader title="Payment collection" subtitle="Choose where members send their contributions." />
            <CardBody><div className="grid gap-3 sm:grid-cols-2">{COLLECTION_METHODS.map((method) => <button type="button" key={method.value} onClick={() => setValue('collectionMethod', method.value as 'ORGANISER' | 'BENEFICIARY')} className={`rounded-xl border p-5 text-left transition ${values.collectionMethod === method.value ? 'border-brand-500 bg-brand-50' : 'border-line hover:border-brand-200'}`}><span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-brand-600"><CreditCard className="h-4 w-4" /></span><p className="mt-3 font-bold text-ink">{method.label}</p><p className="mt-1 text-xs leading-relaxed text-muted">{method.description}</p></button>)}</div><p className="mt-4 flex items-start gap-2 text-xs text-muted"><Info className="mt-0.5 h-4 w-4 shrink-0" />Adashi never holds contributions. Members pay outside the platform and report the payment; you verify it.</p></CardBody>
          </>}

          {step === 3 && <>
            <CardHeader title="Members" subtitle="Set the member limit. You can invite people after the group is created." />
            <CardBody className="space-y-4">
              <Field label="Member limit" error={errors.memberLimit?.message} hint="Must fit within the plan you select in the next step." required><Input type="number" min={2} max={500} {...register('memberLimit', { valueAsNumber: true })} /></Field>
              <Card className="bg-canvas p-4"><p className="text-sm font-bold text-ink">Invitations</p><p className="mt-1 text-sm text-muted">After creating the group, open the Members tab to invite members by email or phone, or share the group code.</p></Card>
            </CardBody>
          </>}

          {step === 4 && <>
            <CardHeader title="Plan & activation" subtitle="Your free entitlement or a one-time purchase activates this round." />
            <CardBody className="space-y-4">
              <button type="button" disabled={!freeAvailable} onClick={() => setValue('activation', 'FREE')} className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${values.activation === 'FREE' ? 'border-brand-500 bg-brand-50' : 'border-line'}`}><Gift className="h-5 w-5 text-brand-600" /><span className="flex-1"><strong className="block text-ink">Free Starter activation</strong><span className="text-xs text-muted">{freeAvailable ? 'Available — up to 10 members, used once' : 'Already used on your account'}</span></span>{values.activation === 'FREE' && <CheckCircle2 className="h-5 w-5 text-brand-600" />}</button>
              <button type="button" onClick={() => setValue('activation', 'PURCHASE')} className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition ${values.activation === 'PURCHASE' ? 'border-brand-500 bg-brand-50' : 'border-line'}`}><CreditCard className="h-5 w-5 text-brand-600" /><span className="flex-1"><strong className="block text-ink">One-time paid activation</strong><span className="text-xs text-muted">Choose a plan and report payment for manual verification</span></span>{values.activation === 'PURCHASE' && <CheckCircle2 className="h-5 w-5 text-brand-600" />}</button>
              {values.activation === 'PURCHASE' && (
                <div className="grid gap-3 sm:grid-cols-3">{plans.data?.filter((plan) => plan.code !== 'ENTERPRISE').map((plan) => <button type="button" key={plan.id} onClick={() => setValue('planId', plan.id)} className={`rounded-xl border p-4 text-left ${values.planId === plan.id ? 'border-brand-500 bg-brand-50' : 'border-line'}`}><p className="font-bold text-ink">{plan.name}</p><p className="tabular mt-1 text-sm font-semibold text-brand-700">{formatCurrency(plan.price)}</p><p className="text-xs text-muted">up to {plan.memberLimit} members</p></button>)}</div>
              )}
              {Number(values.memberLimit) > 10 && values.activation === 'FREE' && <p className="rounded-xl bg-red-50 p-3 text-sm text-danger">Free Starter supports up to 10 members. Choose a paid plan or reduce the member limit.</p>}
            </CardBody>
          </>}

          {error && <p className="mx-5 mb-4 rounded-xl bg-red-50 p-3 text-sm font-medium text-danger">{error}</p>}
          <div className="flex items-center justify-between border-t border-line bg-canvas/60 px-5 py-4">
            <Button type="button" variant="outline" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0}>Back</Button>
            {step < steps.length - 1 ? <Button type="button" onClick={next}>Continue <ArrowRight className="h-4 w-4" /></Button> : <Button type="submit" loading={submitting}>Create group</Button>}
          </div>
        </Card>
      </form>
      <p className="text-center text-xs text-muted">Creating a group does not start contributions until the round is activated.</p>
    </div>
  );
}
