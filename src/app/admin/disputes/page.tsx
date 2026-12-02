'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowUpRight, CheckCircle2, Eye, Gavel } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardHeader, Dialog, EmptyState, Field, LoadingState, Select, Textarea, useToast } from '@/components/ui';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { Payout } from '@/types';

type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED';
type Dispute = {
  id: string; payoutId?: string; refundId?: string; raisedBy: string; reason: string;
  status: DisputeStatus; resolutionNotes?: string; createdAt: string; payout?: Payout;
};

const statusTone = (status: string) => status === 'RESOLVED' ? 'success' as const : status === 'REJECTED' ? 'neutral' as const : status === 'UNDER_REVIEW' ? 'info' as const : 'danger' as const;

export default function AdminDisputesPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const disputes = useQuery({ queryKey: ['admin', 'disputes'], queryFn: async () => (await api.get<Dispute[]>('/admin/disputes')).data ?? [] });
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<'resolve' | 'escalate' | null>(null);
  const [decision, setDecision] = React.useState('RESOLVED');
  const [notes, setNotes] = React.useState('');
  const [reason, setReason] = React.useState('');

  const detail = useQuery({
    queryKey: ['admin', 'disputes', selectedId],
    queryFn: async () => (await api.get<Dispute>(`/admin/disputes/${selectedId}`)).data,
    enabled: Boolean(selectedId),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'disputes'] });
  const resolve = useMutation({
    mutationFn: ({ id, decision, notes }: { id: string; decision: string; notes: string }) => api.post(`/admin/disputes/${id}/resolve`, { decision, resolutionNotes: notes }),
    onSuccess: (response) => { refresh(); reset(); push({ title: 'Dispute resolved', description: response.message ?? 'The decision was recorded.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to resolve dispute', description: 'Check your permissions and try again.', variant: 'error' }),
  });
  const escalate = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.post(`/admin/disputes/${id}/escalate`, { reason }),
    onSuccess: (response) => { refresh(); reset(); push({ title: 'Dispute escalated', description: response.message ?? 'Marked as under review.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to escalate dispute', description: 'Check your permissions and try again.', variant: 'error' }),
  });

  function reset() { setMode(null); setDecision('RESOLVED'); setNotes(''); setReason(''); }
  function close() { setSelectedId(null); reset(); }
  function open(item: Dispute) { setSelectedId(item.id); reset(); }
  const selected = disputes.data?.find((item) => item.id === selectedId);

  return (
    <div className="space-y-6 animate-in">
      <div>
        <p className="text-sm font-semibold text-brand-600">Admin portal · Oversight</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Disputes</h1>
        <p className="mt-1 text-sm text-muted">Review raised payout disputes, record decisions and escalate when needed.</p>
      </div>

      <Card>
        <CardHeader title="All disputes" subtitle={`${disputes.data?.length ?? 0} cases`} />
        {disputes.isLoading ? <LoadingState label="Loading disputes…" /> : disputes.data?.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Reason</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Related payout</th><th className="px-5 py-3">Raised</th><th className="px-5 py-3 text-right">Actions</th>
                </tr></thead>
                <tbody>
                  {disputes.data.map((item) => (
                    <tr key={item.id} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="max-w-xs px-5 py-3"><p className="truncate font-semibold text-ink">{item.reason}</p><p className="text-xs text-muted">{formatDateTime(item.createdAt)}</p></td>
                      <td className="px-5 py-3"><Badge tone={statusTone(item.status)}>{item.status.replace(/_/g, ' ').toLowerCase()}</Badge></td>
                      <td className="px-5 py-3 text-muted">{item.payout ? <span><span className="tabular font-semibold text-ink">{formatCurrency(item.payout.amount)}</span> · {item.payout.beneficiaryName}</span> : (item.refundId ?? '—')}</td>
                      <td className="px-5 py-3 text-xs text-muted">{item.raisedBy}</td>
                      <td className="px-5 py-3 text-right"><Button size="sm" variant="ghost" onClick={() => open(item)}><Eye className="h-3.5 w-3.5" />Details</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {disputes.data.map((item) => (
                <Card key={item.id} className="p-4">
                  <div className="flex items-start justify-between gap-2"><p className="min-w-0 flex-1 text-sm font-bold text-ink">{item.reason}</p><Badge tone={statusTone(item.status)}>{item.status.replace(/_/g, ' ').toLowerCase()}</Badge></div>
                  <p className="mt-2 text-xs text-muted">{item.payout ? `${formatCurrency(item.payout.amount)} · ${item.payout.beneficiaryName}` : (item.refundId ?? 'No related payout')} · {formatDateTime(item.createdAt)}</p>
                  <Button size="sm" variant="ghost" className="mt-3" onClick={() => open(item)}><Eye className="h-3.5 w-3.5" />Details</Button>
                </Card>
              ))}
            </div>
          </>
        ) : <EmptyState title="No disputes" description="Raised disputes will appear here." icon={<AlertCircle className="h-6 w-6" />} />}
      </Card>

      <Dialog open={Boolean(selectedId)} onClose={close} title="Dispute details" description={selected ? `Raised ${formatDateTime(selected.createdAt)}` : undefined} size="lg">
        {detail.isLoading ? <LoadingState label="Loading dispute…" /> : detail.data || selected ? (
          <div className="space-y-5">
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                ['Status', (detail.data?.status ?? selected?.status ?? '').replace(/_/g, ' ').toLowerCase()],
                ['Raised by', detail.data?.raisedBy ?? selected?.raisedBy ?? '—'],
                ['Related payout', selected?.payout ? `${formatCurrency(selected.payout.amount)} · ${selected.payout.beneficiaryName}` : (detail.data?.payoutId ?? '—')],
                ['Resolution notes', detail.data?.resolutionNotes ?? '—'],
              ].map(([label, value]) => <div key={label} className="rounded-xl bg-canvas p-3"><p className="text-xs text-muted">{label}</p><p className="mt-1 text-sm font-bold text-ink">{value}</p></div>)}
            </div>
            <div className="rounded-xl border border-line p-3"><p className="text-xs font-semibold uppercase text-muted">Reason</p><p className="mt-1 text-sm text-ink">{detail.data?.reason ?? selected?.reason}</p></div>

            {mode === null && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                <Button variant="outline" onClick={() => { setMode('resolve'); setNotes(''); }}><CheckCircle2 className="h-4 w-4" />Record decision</Button>
                <Button variant="outline" onClick={() => { setMode('escalate'); setReason(''); }}><ArrowUpRight className="h-4 w-4" />Escalate for review</Button>
              </div>
            )}

            {mode === 'resolve' && (
              <div className="space-y-4 border-t border-line pt-4">
                <p className="flex items-center gap-2 text-sm font-bold text-ink"><Gavel className="h-4 w-4" />Resolution decision</p>
                <Field label="Decision" required><Select value={decision} onChange={(event) => setDecision(event.target.value)}><option value="RESOLVED">Resolve in favour of the raiser</option><option value="REJECTED">Reject the dispute</option></Select></Field>
                <Field label="Resolution notes" required hint="Recorded in the audit log with your decision."><Textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Describe the evidence and conclusion" /></Field>
                <div className="flex flex-wrap gap-2"><Button loading={resolve.isPending} onClick={() => { if (!selectedId) return; if (!notes.trim()) { push({ title: 'Notes required', description: 'Record notes for this decision.', variant: 'error' }); return; } resolve.mutate({ id: selectedId, decision, notes: notes.trim() }); }}>Save decision</Button><Button variant="ghost" onClick={() => setMode(null)}>Cancel</Button></div>
              </div>
            )}

            {mode === 'escalate' && (
              <div className="space-y-4 border-t border-line pt-4">
                <p className="flex items-center gap-2 text-sm font-bold text-ink"><ArrowUpRight className="h-4 w-4" />Escalate for review</p>
                <Field label="Reason" required><Textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Why should this case be escalated?" /></Field>
                <div className="flex flex-wrap gap-2"><Button variant="secondary" loading={escalate.isPending} onClick={() => { if (!selectedId) return; if (!reason.trim()) { push({ title: 'Reason required', description: 'Explain the escalation.', variant: 'error' }); return; } escalate.mutate({ id: selectedId, reason: reason.trim() }); }}>Escalate</Button><Button variant="ghost" onClick={() => setMode(null)}>Cancel</Button></div>
              </div>
            )}
          </div>
        ) : <EmptyState title="Dispute unavailable" description="This dispute could not be loaded." />}
      </Dialog>
    </div>
  );
}
