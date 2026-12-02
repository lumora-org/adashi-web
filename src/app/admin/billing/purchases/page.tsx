'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, Info, XCircle } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardHeader, Dialog, EmptyState, Field, Input, LoadingState, Textarea, useToast } from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Purchase } from '@/types';

type AdminPurchase = Purchase & { organiserName?: string; groupName?: string };

const statusTone = (status: string) => status === 'SUCCESSFUL' || status === 'PAID' ? 'success' as const : status === 'FAILED' || status === 'CANCELLED' || status === 'REFUNDED' ? 'danger' as const : status === 'PAYMENT_REPORTED' ? 'info' as const : 'warning' as const;

export default function AdminPurchasesPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const purchases = useQuery({ queryKey: ['admin', 'billing', 'purchases'], queryFn: async () => (await api.get<AdminPurchase[]>('/admin/billing/group-purchases')).data ?? [] });
  const [verifyTarget, setVerifyTarget] = React.useState<AdminPurchase | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<AdminPurchase | null>(null);
  const [reference, setReference] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [reason, setReason] = React.useState('');

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'billing', 'purchases'] });
  const verify = useMutation({
    mutationFn: ({ id, reference, notes }: { id: string; reference: string; notes: string }) => api.post(`/admin/billing/group-purchases/${id}/verify`, { verificationReference: reference, notes }),
    onSuccess: (response) => { refresh(); close(); push({ title: 'Purchase verified', description: response.message ?? 'Verification reference recorded.', variant: 'success' }); },
    onError: () => push({ title: 'Verification failed', description: 'Check your permission and the reference provided.', variant: 'error' }),
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.post(`/admin/billing/group-purchases/${id}/reject`, { reason }),
    onSuccess: (response) => { refresh(); close(); push({ title: 'Purchase rejected', description: response.message ?? 'The reason was recorded in the audit log.', variant: 'success' }); },
    onError: () => push({ title: 'Rejection failed', description: 'Check your permission and try again.', variant: 'error' }),
  });

  function close() { setVerifyTarget(null); setRejectTarget(null); setReference(''); setNotes(''); setReason(''); }
  function submitVerify() {
    if (!verifyTarget) return;
    if (!reference.trim()) { push({ title: 'Reference required', description: 'Enter the verification reference.', variant: 'error' }); return; }
    verify.mutate({ id: verifyTarget.id, reference: reference.trim(), notes: notes.trim() });
  }
  function submitReject() {
    if (!rejectTarget) return;
    if (!reason.trim()) { push({ title: 'Reason required', description: 'Explain why this payment was rejected.', variant: 'error' }); return; }
    reject.mutate({ id: rejectTarget.id, reason: reason.trim() });
  }

  return (
    <div className="space-y-6 animate-in">
      <div>
        <p className="text-sm font-semibold text-brand-600">Admin portal · Billing</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Group purchases</h1>
        <p className="mt-1 text-sm text-muted">Verify or reject reported one-time plan payments with an auditable reference.</p>
      </div>

      <Card className="flex items-start gap-3 border-info/30 bg-blue-50 p-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" />
        <p className="text-sm text-ink"><strong>Platform revenue is separate from group contribution money.</strong> These are one-time plan purchases paid to Adashi. Group contributions and payouts are recorded between members and are never held in custody by the platform.</p>
      </Card>

      <Card>
        <CardHeader title="Reported purchases" subtitle={`${purchases.data?.length ?? 0} purchase records`} />
        {purchases.isLoading ? <LoadingState label="Loading purchases…" /> : purchases.data?.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Organiser</th><th className="px-5 py-3">Group</th><th className="px-5 py-3">Plan</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Reference</th><th className="px-5 py-3">Evidence</th><th className="px-5 py-3 text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {purchases.data.map((purchase) => (
                    <tr key={purchase.id} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="px-5 py-3 font-semibold text-ink">{purchase.organiserName ?? '—'}</td>
                      <td className="px-5 py-3 text-muted">{purchase.groupName ?? '—'}</td>
                      <td className="px-5 py-3 text-muted">{purchase.planName}</td>
                      <td className="tabular px-5 py-3 font-semibold text-ink">{formatCurrency(purchase.amount)}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(purchase.paymentStatus)}>{purchase.paymentStatus.replace(/_/g, ' ').toLowerCase()}</Badge></td>
                      <td className="tabular px-5 py-3 text-xs text-muted">{purchase.paymentReference || '—'}</td>
                      <td className="px-5 py-3 text-xs text-muted">{purchase.evidenceName ?? '—'}</td>
                      <td className="px-5 py-3"><div className="flex justify-end gap-1.5"><PurchaseActions purchase={purchase} onVerify={() => setVerifyTarget(purchase)} onReject={() => setRejectTarget(purchase)} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {purchases.data.map((purchase) => (
                <Card key={purchase.id} className="p-4">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-bold text-ink">{purchase.planName}</p><p className="text-xs text-muted">{purchase.groupName ?? '—'} · {purchase.organiserName ?? '—'}</p></div><Badge tone={statusTone(purchase.paymentStatus)}>{purchase.paymentStatus.replace(/_/g, ' ').toLowerCase()}</Badge></div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div><span className="block text-muted">Amount</span><span className="tabular font-semibold text-ink">{formatCurrency(purchase.amount)}</span></div><div><span className="block text-muted">Reference</span><span className="block truncate font-semibold text-ink">{purchase.paymentReference || '—'}</span></div><div className="col-span-2"><span className="block text-muted">Evidence</span><span className="font-semibold text-ink">{purchase.evidenceName ?? 'None provided'}</span></div></div>
                  <div className="mt-3 flex flex-wrap gap-2"><PurchaseActions purchase={purchase} onVerify={() => setVerifyTarget(purchase)} onReject={() => setRejectTarget(purchase)} /></div>
                </Card>
              ))}
            </div>
          </>
        ) : <EmptyState title="No purchases found" description="Reported plan purchases will appear here." icon={<CreditCard className="h-6 w-6" />} />}
      </Card>

      <Dialog open={Boolean(verifyTarget)} onClose={close} title="Verify purchase" description={`${verifyTarget?.planName ?? ''} · ${verifyTarget ? formatCurrency(verifyTarget.amount) : ''}`} size="sm"
        footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button loading={verify.isPending} onClick={submitVerify}><CheckCircle2 className="h-4 w-4" />Verify payment</Button></>}>
        <div className="space-y-4">
          <Field label="Verification reference" required hint="Bank or payment provider reference for this verification.">
            <Input placeholder="e.g. TXN-2026-00421" value={reference} onChange={(event) => setReference(event.target.value)} />
          </Field>
          <Field label="Notes" hint="Optional. Recorded in the audit log with the verification.">
            <Textarea rows={3} placeholder="Add context for the audit trail" value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          <p className="text-xs text-muted">Reported on {formatDate(verifyTarget?.createdAt)} · Evidence: {verifyTarget?.evidenceName ?? 'none provided'}.</p>
        </div>
      </Dialog>

      <Dialog open={Boolean(rejectTarget)} onClose={close} title="Reject purchase" description="The organiser will see this payment as failed." size="sm"
        footer={<><Button variant="outline" onClick={close}>Cancel</Button><Button variant="danger" loading={reject.isPending} onClick={submitReject}><XCircle className="h-4 w-4" />Reject payment</Button></>}>
        <Field label="Reason" required hint="Saved to the audit log.">
          <Textarea rows={4} placeholder="Explain why this payment cannot be verified" value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </Dialog>
    </div>
  );
}

function PurchaseActions({ purchase, onVerify, onReject }: { purchase: AdminPurchase; onVerify: () => void; onReject: () => void }) {
  const canReview = purchase.paymentStatus === 'PAYMENT_REPORTED' || purchase.paymentStatus === 'PENDING_PAYMENT' || purchase.paymentStatus === 'PENDING';
  if (!canReview) return <Badge tone="neutral">Reviewed</Badge>;
  return (
    <>
      <Button size="sm" variant="outline" onClick={onVerify}><CheckCircle2 className="h-3.5 w-3.5" />Verify</Button>
      <Button size="sm" variant="ghost" onClick={onReject}><XCircle className="h-3.5 w-3.5" />Reject</Button>
    </>
  );
}
