'use client';

import { useQuery } from '@tanstack/react-query';
import { Info, RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardHeader, EmptyState, LoadingState, useToast } from '@/components/ui';
import { formatDateTime } from '@/lib/utils';
import type { Entitlement } from '@/types';

type AdminEntitlement = Entitlement & { userId: string; userName?: string };

const statusTone = (status: string) => status === 'AVAILABLE' ? 'success' as const : status === 'RESERVED' ? 'warning' as const : status === 'USED' ? 'info' as const : 'neutral' as const;

export default function AdminEntitlementsPage() {
  const { push } = useToast();
  const entitlements = useQuery({ queryKey: ['admin', 'entitlements'], queryFn: async () => (await api.get<AdminEntitlement[]>('/admin/entitlements')).data ?? [] });

  const refresh = async () => {
    await entitlements.refetch();
    push({ title: 'Entitlements refreshed', description: 'The latest records are shown.', variant: 'info' });
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600">Admin portal · Billing</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Entitlements</h1>
          <p className="mt-1 text-sm text-muted">Free Starter access: reserved, used and available states per user.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="h-4 w-4" />Refresh</Button>
      </div>

      <Card className="flex items-start gap-3 border-info/30 bg-blue-50 p-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" />
        <p className="text-sm text-ink"><strong>Read-only by design.</strong> Resetting a consumed entitlement requires elevated permission and an immutable audit record — that action is not offered in this UI.</p>
      </Card>

      <Card>
        <CardHeader title="Free Starter entitlements" subtitle={`${entitlements.data?.length ?? 0} records`} />
        {entitlements.isLoading ? <LoadingState label="Loading entitlements…" /> : entitlements.data?.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">User</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Member limit</th><th className="px-5 py-3">Reserved</th><th className="px-5 py-3">Used</th>
                </tr></thead>
                <tbody>
                  {entitlements.data.map((entitlement) => (
                    <tr key={entitlement.userId} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="px-5 py-3 font-semibold text-ink">{entitlement.userName ?? `User ${entitlement.userId}`}</td>
                      <td className="px-5 py-3 text-muted">{entitlement.entitlementType.replace(/_/g, ' ').toLowerCase()}</td>
                      <td className="px-5 py-3"><Badge tone={statusTone(entitlement.status)}>{entitlement.status.toLowerCase()}</Badge></td>
                      <td className="tabular px-5 py-3 text-ink">{entitlement.memberLimit}</td>
                      <td className="px-5 py-3 text-xs text-muted">{formatDateTime(entitlement.reservedAt)}</td>
                      <td className="px-5 py-3 text-xs text-muted">{formatDateTime(entitlement.usedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {entitlements.data.map((entitlement) => (
                <Card key={entitlement.userId} className="p-4">
                  <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-bold text-ink">{entitlement.userName ?? `User ${entitlement.userId}`}</p><p className="text-xs text-muted">Limit {entitlement.memberLimit} members</p></div><Badge tone={statusTone(entitlement.status)}>{entitlement.status.toLowerCase()}</Badge></div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div><span className="block text-muted">Reserved</span><span className="font-semibold text-ink">{formatDateTime(entitlement.reservedAt)}</span></div><div><span className="block text-muted">Used</span><span className="font-semibold text-ink">{formatDateTime(entitlement.usedAt)}</span></div></div>
                </Card>
              ))}
            </div>
          </>
        ) : <EmptyState title="No entitlements found" description="Free Starter records will appear here." icon={<ShieldCheck className="h-6 w-6" />} />}
      </Card>
    </div>
  );
}
