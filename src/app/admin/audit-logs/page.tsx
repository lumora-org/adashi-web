'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { LockKeyhole, RefreshCw, ScrollText, Search } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardHeader, EmptyState, Input, LoadingState, useToast } from '@/components/ui';
import { formatDateTime } from '@/lib/utils';
import type { AuditLog } from '@/types';

export default function AdminAuditLogsPage() {
  const { push } = useToast();
  const logs = useQuery({ queryKey: ['admin', 'audit-logs'], queryFn: async () => (await api.get<AuditLog[]>('/admin/audit-logs')).data ?? [] });
  const [action, setAction] = React.useState('');
  const [resource, setResource] = React.useState('');

  const refresh = async () => {
    await logs.refetch();
    push({ title: 'Audit log refreshed', description: 'The latest entries are shown.', variant: 'info' });
  };

  const filtered = React.useMemo(() => {
    const actionTerm = action.trim().toLowerCase();
    const resourceTerm = resource.trim().toLowerCase();
    return (logs.data ?? []).filter((log) => {
      if (actionTerm && !log.action.toLowerCase().includes(actionTerm)) return false;
      if (resourceTerm && !`${log.resourceType} ${log.resourceId}`.toLowerCase().includes(resourceTerm)) return false;
      return true;
    });
  }, [logs.data, action, resource]);

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600">Admin portal · Oversight</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Audit logs</h1>
          <p className="mt-1 text-sm text-muted">A complete, chronological record of platform actions.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="h-4 w-4" />Refresh</Button>
      </div>

      <Card className="flex items-start gap-3 border-info/30 bg-blue-50 p-4">
        <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-info" />
        <p className="text-sm text-ink"><strong>Append-only record.</strong> Audit entries cannot be edited or deleted by administrators; every action is retained with its actor and reason.</p>
      </Card>

      <Card>
        <CardHeader title="Activity" subtitle={`${filtered.length} of ${logs.data?.length ?? 0} entries`} action={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted" /><Input className="pl-10" placeholder="Filter by action" value={action} onChange={(event) => setAction(event.target.value)} aria-label="Filter by action" /></div>
            <Input placeholder="Filter by resource" value={resource} onChange={(event) => setResource(event.target.value)} aria-label="Filter by resource" className="sm:w-48" />
          </div>
        } />
        {logs.isLoading ? <LoadingState label="Loading audit logs…" /> : filtered.length === 0 ? (
          <EmptyState title="No matching entries" description="Try a different action or resource filter." icon={<ScrollText className="h-6 w-6" />} />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line bg-canvas/70 text-left text-xs font-bold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Action</th><th className="px-5 py-3">Actor</th><th className="px-5 py-3">Resource</th><th className="px-5 py-3">Reason</th><th className="px-5 py-3">Timestamp</th>
                </tr></thead>
                <tbody>
                  {filtered.map((log) => (
                    <tr key={log.id} className="border-b border-line last:border-0 hover:bg-canvas/50">
                      <td className="px-5 py-3"><Badge tone="neutral">{log.action.replace(/_/g, ' ').toLowerCase()}</Badge></td>
                      <td className="px-5 py-3 font-semibold text-ink">{log.actorName}</td>
                      <td className="px-5 py-3 text-muted">{log.resourceType}<span className="block truncate text-xs">{log.resourceId}</span></td>
                      <td className="max-w-xs px-5 py-3 text-xs text-muted">{log.reason ?? '—'}</td>
                      <td className="px-5 py-3 text-xs text-muted">{formatDateTime(log.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-4 md:hidden">
              {filtered.map((log) => (
                <Card key={log.id} className="p-4">
                  <div className="flex items-start justify-between gap-2"><Badge tone="neutral">{log.action.replace(/_/g, ' ').toLowerCase()}</Badge><span className="text-xs text-muted">{formatDateTime(log.createdAt)}</span></div>
                  <p className="mt-2 text-sm font-bold text-ink">{log.actorName}</p>
                  <p className="text-xs text-muted">{log.resourceType} · {log.resourceId}</p>
                  {log.reason && <p className="mt-2 rounded-lg bg-canvas p-2 text-xs text-ink">{log.reason}</p>}
                </Card>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
