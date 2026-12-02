'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CircleDollarSign, RefreshCw, Wallet } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, LoadingState, StatCard, useToast } from '@/components/ui';
import { addMoney, formatCurrency, formatDate } from '@/lib/utils';
import { CONTRIBUTION_STATUS_LABEL, PAYOUT_STATUS_LABEL } from '@/lib/constants';
import type { Contribution, Payout, Refund, WithdrawalRequest } from '@/types';

type Oversight = {
  contributions: Contribution[];
  payouts: Payout[];
  withdrawals: WithdrawalRequest[];
  refunds: Refund[];
  revenue: string;
};

export default function FinancialOversightPage() {
  const { push } = useToast();
  const oversight = useQuery({ queryKey: ['admin', 'financial-oversight'], queryFn: async () => (await api.get<Oversight>('/admin/financial-oversight')).data });

  const refresh = async () => {
    await oversight.refetch();
    push({ title: 'Oversight data refreshed', description: 'Latest recorded figures are shown.', variant: 'info' });
  };

  if (oversight.isLoading) return <LoadingState label="Loading financial oversight…" />;
  if (!oversight.data) return <Card><EmptyState title="No oversight data available" description="Financial records could not be loaded." /></Card>;
  const data = oversight.data;

  const sumContributions = (status: Contribution['status']) => data.contributions.filter((item) => item.status === status).reduce((total, item) => addMoney(total, item.amount), '0.00');
  const countContributions = (status: Contribution['status']) => data.contributions.filter((item) => item.status === status).length;
  const sumPayouts = (status: Payout['status']) => data.payouts.filter((item) => item.status === status).reduce((total, item) => addMoney(total, item.amount), '0.00');
  const countPayouts = (status: Payout['status']) => data.payouts.filter((item) => item.status === status).length;
  const refundTotal = data.refunds.reduce((total, item) => addMoney(total, item.amount), '0.00');
  const withdrawalTotal = data.withdrawals.reduce((total, item) => addMoney(total, item.approvedRefundAmount ?? item.proposedRefundAmount), '0.00');

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-600">Admin portal · Oversight</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Financial oversight</h1>
          <p className="mt-1 text-sm text-muted">Aggregated view of recorded contributions, payouts, withdrawals and refunds.</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="h-4 w-4" />Refresh</Button>
      </div>

      <Card className="flex items-start gap-3 border-danger/30 bg-red-50 p-4">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
        <p className="text-sm font-bold text-ink">Oversight only — no wallet, no custody, no silent edits.</p>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Verified contributions" value={formatCurrency(sumContributions('VERIFIED'), { compact: true })} hint={`${countContributions('VERIFIED')} verified records`} icon={<CircleDollarSign className="h-5 w-5" />} tone="success" />
        <StatCard label="Awaiting verification" value={countContributions('REPORTED')} hint={formatCurrency(sumContributions('REPORTED'), { compact: true })} icon={<Wallet className="h-5 w-5" />} tone="warning" />
        <StatCard label="Payouts sent" value={countPayouts('SENT')} hint={formatCurrency(sumPayouts('SENT'), { compact: true })} icon={<Wallet className="h-5 w-5" />} tone="info" />
        <StatCard label="Confirmed payouts" value={countPayouts('CONFIRMED_BY_MEMBER') + countPayouts('CONFIRMED_BY_ORGANISER')} hint={formatCurrency(addMoney(sumPayouts('CONFIRMED_BY_MEMBER'), sumPayouts('CONFIRMED_BY_ORGANISER')), { compact: true })} icon={<CircleDollarSign className="h-5 w-5" />} tone="success" />
        <StatCard label="Disputed payouts" value={countPayouts('DISPUTED')} hint={formatCurrency(sumPayouts('DISPUTED'), { compact: true })} icon={<AlertTriangle className="h-5 w-5" />} tone="danger" />
        <StatCard label="Withdrawal requests" value={data.withdrawals.length} hint={formatCurrency(withdrawalTotal, { compact: true })} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Refunds recorded" value={data.refunds.length} hint={formatCurrency(refundTotal, { compact: true })} icon={<CircleDollarSign className="h-5 w-5" />} />
        <Card className="border-brand-500/40 bg-brand-50 p-4 sm:p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Platform revenue (separate)</p>
          <p className="tabular mt-2 truncate text-xl font-bold text-ink sm:text-2xl">{formatCurrency(data.revenue, { compact: true })}</p>
          <p className="mt-1 text-xs text-brand-700">One-time plan purchases only — never group money</p>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Contribution status breakdown" subtitle="Recorded (excluding awaiting payment)" />
          <CardBody className="space-y-2">
            {(['REPORTED', 'VERIFIED', 'REJECTED', 'OVERDUE', 'REVERSED'] as Contribution['status'][]).map((status) => (
              <div key={status} className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2.5">
                <div className="min-w-0"><p className="text-sm font-semibold text-ink">{CONTRIBUTION_STATUS_LABEL[status]}</p><p className="tabular text-xs text-muted">{formatCurrency(sumContributions(status))}</p></div>
                <span className="tabular text-sm font-bold text-ink">{countContributions(status)}</span>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Payout status breakdown" subtitle="Recorded payouts by state" />
          <CardBody className="space-y-2">
            {(['SENT', 'CONFIRMED_BY_MEMBER', 'CONFIRMED_BY_ORGANISER', 'DISPUTED'] as Payout['status'][]).map((status) => (
              <div key={status} className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2.5">
                <div className="min-w-0"><p className="text-sm font-semibold text-ink">{PAYOUT_STATUS_LABEL[status]}</p><p className="tabular text-xs text-muted">{formatCurrency(sumPayouts(status))}</p></div>
                <span className="tabular text-sm font-bold text-ink">{countPayouts(status)}</span>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Withdrawals" subtitle={`${data.withdrawals.length} requests · latest first`} />
          <CardBody className="space-y-2">
            {data.withdrawals.length ? data.withdrawals.slice(0, 8).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-sm">
                <div className="min-w-0"><p className="font-semibold text-ink">{item.memberName}</p><p className="truncate text-xs text-muted">{item.reason}</p></div>
                <div className="flex items-center gap-2"><span className="tabular font-semibold text-ink">{formatCurrency(item.approvedRefundAmount ?? item.proposedRefundAmount)}</span><Badge tone={item.status === 'SETTLED' ? 'success' : item.status === 'REJECTED' || item.status === 'CANCELLED' ? 'danger' : 'warning'}>{item.status.replace(/_/g, ' ').toLowerCase()}</Badge></div>
              </div>
            )) : <EmptyState title="No withdrawals" />}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Refunds" subtitle={`${data.refunds.length} records · ${formatCurrency(refundTotal)} total`} />
          <CardBody className="space-y-2">
            {data.refunds.length ? data.refunds.slice(0, 8).map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-sm">
                <div className="min-w-0"><p className="font-semibold text-ink">{formatCurrency(item.amount)}</p><p className="text-xs text-muted">{formatDate(item.sentAt)} · {item.paymentMethod.replace(/_/g, ' ').toLowerCase()}</p></div>
                <Badge tone={item.status === 'CONFIRMED' ? 'success' : item.status === 'DISPUTED' ? 'danger' : 'neutral'}>{item.status.toLowerCase()}</Badge>
              </div>
            )) : <EmptyState title="No refunds" />}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
