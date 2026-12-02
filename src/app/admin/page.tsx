'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Activity, AlertCircle, CheckCircle2, CircleDollarSign, ClipboardList,
  Clock3, Receipt, RefreshCw, Users, UsersRound,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { Button, Card, CardBody, CardHeader, EmptyState, LoadingState, StatCard, useToast } from '@/components/ui';
import { formatCurrency, timeAgo } from '@/lib/utils';
import type { AdminDashboard } from '@/types';

function BarChart({ title, subtitle, data, format }: { title: string; subtitle?: string; data: { month: string; value: number }[]; format?: (value: number) => string }) {
  const max = Math.max(1, ...data.map((item) => item.value));
  return (
    <Card>
      <CardHeader title={title} subtitle={subtitle} />
      <CardBody>
        {data.length ? (
          <div className="flex items-end gap-1.5 sm:gap-3">
            {data.map((item) => (
              <div key={`${title}-${item.month}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <span className="tabular w-full truncate text-center text-[10px] font-bold text-ink">{format ? format(item.value) : item.value}</span>
                <div className="flex h-28 w-full items-end">
                  <div className="w-full rounded-t-md bg-brand-500/85 transition-colors hover:bg-brand-600" style={{ height: `${Math.max(4, Math.round((item.value / max) * 100))}%` }} role="img" aria-label={`${item.month}: ${item.value}`} />
                </div>
                <span className="text-[10px] font-medium text-muted">{item.month}</span>
              </div>
            ))}
          </div>
        ) : <EmptyState title="No data yet" description="Chart data will appear as activity is recorded." />}
      </CardBody>
    </Card>
  );
}

export default function AdminOverviewPage() {
  const { push } = useToast();
  const dashboard = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: async () => (await api.get<AdminDashboard>('/admin/dashboard')).data,
  });

  const refresh = async () => {
    await dashboard.refetch();
    push({ title: 'Overview refreshed', description: 'The latest platform figures are shown.', variant: 'info' });
  };

  if (dashboard.isLoading) return <LoadingState label="Loading platform overview…" />;
  const data = dashboard.data;

  if (!data) return <Card><EmptyState title="No overview data available" description="The dashboard could not be loaded. Refresh to try again." /></Card>;

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600">Admin portal</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Platform overview</h1>
          <p className="mt-1 text-sm text-muted">A read-only view of platform health, with the actions that need attention.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="h-4 w-4" />Refresh</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total users" value={data.totalUsers} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Active users" value={data.activeUsers} hint={`${data.suspendedUsers} suspended`} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
        <StatCard label="Groups" value={data.totalGroups} hint={`${data.activeGroups} active`} icon={<UsersRound className="h-5 w-5" />} />
        <StatCard label="Active rounds" value={data.activeRounds} icon={<Activity className="h-5 w-5" />} tone="info" />
        <StatCard label="Completed rounds" value={data.completedRounds} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Pending purchases" value={data.pendingPurchases} hint="Awaiting verification" icon={<Receipt className="h-5 w-5" />} tone="warning" />
        <StatCard label="Verified revenue" value={formatCurrency(data.verifiedRevenue, { compact: true })} hint="Platform purchases only" icon={<CircleDollarSign className="h-5 w-5" />} tone="success" />
        <StatCard label="Pending disputes" value={data.pendingDisputes} hint="Open or under review" icon={<AlertCircle className="h-5 w-5" />} tone="danger" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <BarChart title="Registrations" subtitle="New users by month" data={data.registrations.map((item) => ({ month: item.month, value: item.count }))} />
        <BarChart title="Groups created" subtitle="New groups by month" data={data.groupsCreated.map((item) => ({ month: item.month, value: item.count }))} />
        <BarChart title="Revenue by month" subtitle="Verified platform purchases" data={data.revenueByMonth.map((item) => ({ month: item.month, value: item.amount }))} format={(value) => formatCurrency(value, { compact: true, decimals: false })} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent activity" subtitle="Latest audited platform actions" />
          <CardBody className="space-y-1">
            {data.recentActivity.length ? data.recentActivity.map((item) => (
              <div key={item.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 rounded-lg px-2 py-2.5 hover:bg-canvas">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{item.action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())}</p>
                  <p className="text-xs text-muted">{item.actorName} · {item.resourceType}{item.resourceId ? ` ${item.resourceId}` : ''}</p>
                </div>
                <span className="text-xs text-muted">{timeAgo(item.createdAt)}</span>
              </div>
            )) : <EmptyState title="No recent activity" description="Audited actions will appear here as they happen." />}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Round status" subtitle="All rounds by current state" />
          <CardBody className="space-y-2">
            {data.roundStatuses.length ? data.roundStatuses.map((item) => (
              <div key={item.status} className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2.5">
                <span className="flex items-center gap-2 text-sm font-medium text-ink"><Clock3 className="h-4 w-4 text-brand-500" />{item.status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())}</span>
                <span className="tabular text-sm font-bold text-ink">{item.count}</span>
              </div>
            )) : <EmptyState title="No rounds recorded" />}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
