'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download, FileText, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, LoadingState, StatCard, useToast } from '@/components/ui';
import { formatCurrency } from '@/lib/utils';

type Report = {
  revenue: string;
  plans: { name: string; purchases: number }[];
  contributionsByMonth: { month: string; amount: number }[];
  payoutsByMonth: { month: string; amount: number }[];
  disputes: number;
  withdrawals: number;
};

function MonthlyChart({ title, data, format }: { title: string; data: { month: string; amount: number }[]; format: (value: number) => string }) {
  const max = Math.max(1, ...data.map((item) => item.amount));
  return (
    <Card>
      <CardHeader title={title} subtitle="Recorded amounts by month" />
      <CardBody>
        {data.length ? (
          <div className="flex items-end gap-1.5 sm:gap-3">
            {data.map((item) => (
              <div key={`${title}-${item.month}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                <span className="tabular w-full truncate text-center text-[10px] font-bold text-ink">{format(item.amount)}</span>
                <div className="flex h-28 w-full items-end">
                  <div className="w-full rounded-t-md bg-brand-500/85 transition-colors hover:bg-brand-600" style={{ height: `${Math.max(4, Math.round((item.amount / max) * 100))}%` }} role="img" aria-label={`${item.month}: ${item.amount}`} />
                </div>
                <span className="text-[10px] font-medium text-muted">{item.month}</span>
              </div>
            ))}
          </div>
        ) : <EmptyState title="No data yet" />}
      </CardBody>
    </Card>
  );
}

export default function AdminReportsPage() {
  const { push } = useToast();
  const reports = useQuery({ queryKey: ['admin', 'reports'], queryFn: async () => (await api.get<Report>('/admin/reports')).data });

  const refresh = async () => {
    await reports.refetch();
    push({ title: 'Reports refreshed', description: 'The latest figures are shown.', variant: 'info' });
  };

  const exportCsv = () => {
    const data = reports.data;
    if (!data) { push({ title: 'Nothing to export', description: 'Report data is still loading.', variant: 'error' }); return; }
    try {
      const rows: (string | number)[][] = [
        ['Section', 'Label', 'Value'],
        ['Summary', 'Verified platform revenue', data.revenue],
        ['Summary', 'Open disputes', data.disputes],
        ['Summary', 'Withdrawals', data.withdrawals],
        ...data.plans.map((plan) => ['Plans', plan.name, plan.purchases]),
        ...data.contributionsByMonth.map((item) => ['Contributions', item.month, item.amount]),
        ...data.payoutsByMonth.map((item) => ['Payouts', item.month, item.amount]),
      ];
      const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'adashi-platform-report.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      push({ title: 'Export prepared', description: 'The CSV report has been generated.', variant: 'success' });
    } catch {
      push({ title: 'Export failed', description: 'The CSV could not be prepared. Try again.', variant: 'error' });
    }
  };

  if (reports.isLoading) return <LoadingState label="Loading reports…" />;
  if (!reports.data) return <Card><EmptyState title="No report data available" description="Reports could not be loaded." /></Card>;
  const data = reports.data;

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600">Admin portal · Reports</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Platform reports</h1>
          <p className="mt-1 text-sm text-muted">Revenue, plan distribution and recorded money movements across the platform.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="h-4 w-4" />Refresh</Button>
          <Button size="sm" onClick={exportCsv}><Download className="h-4 w-4" />Export CSV</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Verified platform revenue" value={formatCurrency(data.revenue, { compact: true })} hint="One-time plan purchases" icon={<BarChart3 className="h-5 w-5" />} tone="success" />
        <StatCard label="Open disputes" value={data.disputes} icon={<FileText className="h-5 w-5" />} tone="danger" />
        <StatCard label="Withdrawals" value={data.withdrawals} icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Plans available" value={data.plans.length} icon={<BarChart3 className="h-5 w-5" />} tone="info" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <MonthlyChart title="Contributions by month" data={data.contributionsByMonth} format={(value) => formatCurrency(value, { compact: true, decimals: false })} />
        <MonthlyChart title="Payouts by month" data={data.payoutsByMonth} format={(value) => formatCurrency(value, { compact: true, decimals: false })} />
      </div>

      <Card>
        <CardHeader title="Plan distribution" subtitle="Purchases recorded per plan" />
        <CardBody className="space-y-2">
          {data.plans.length ? data.plans.map((plan) => {
            const total = data.plans.reduce((sum, item) => sum + item.purchases, 0);
            const share = total ? Math.round((plan.purchases / total) * 100) : 0;
            return (
              <div key={plan.name} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
                <div className="min-w-0"><p className="font-semibold text-ink">{plan.name}</p><p className="text-xs text-muted">{share}% of recorded purchases</p></div>
                <div className="flex items-center gap-3"><div className="h-2 w-24 overflow-hidden rounded-full bg-navy-50 sm:w-40"><div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(0, Math.min(100, share))}%` }} /></div><Badge tone="brand">{plan.purchases} purchases</Badge></div>
              </div>
            );
          }) : <EmptyState title="No plans recorded" />}
        </CardBody>
      </Card>
    </div>
  );
}
