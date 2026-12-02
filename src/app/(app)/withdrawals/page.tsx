'use client';

import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Card, CardBody, EmptyState, LoadingState, StatCard } from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { WithdrawalRequest } from '@/types';

export default function WithdrawalsPage() {
  const requests = useQuery({ queryKey: ['withdrawals', 'all'], queryFn: async () => (await api.get<WithdrawalRequest[]>('/withdrawals')).data ?? [] });
  return (
    <div className="mx-auto max-w-5xl space-y-5 animate-in">
      <div><h1 className="text-2xl font-extrabold tracking-tight text-ink">Withdrawals</h1><p className="mt-1 text-sm text-muted">Track withdrawal requests and settlement status across your groups.</p></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Pending" value={String(requests.data?.filter((item) => item.status === 'PENDING').length ?? 0)} tone="warning" />
        <StatCard label="Approved" value={String(requests.data?.filter((item) => item.status === 'APPROVED' || item.status === 'SETTLEMENT_PENDING').length ?? 0)} />
        <StatCard label="Settled" value={String(requests.data?.filter((item) => item.status === 'SETTLED').length ?? 0)} tone="success" />
      </div>
      {requests.isLoading ? <LoadingState /> : requests.data?.length ? (
        <div className="space-y-3">{requests.data.map((item) => (
          <Card key={item.id}><CardBody className="flex flex-wrap items-center justify-between gap-4"><div><p className="font-bold text-ink">{item.memberName}</p><p className="mt-1 text-xs text-muted">{item.reason}</p><p className="mt-1 text-xs text-muted">Requested {formatDate(item.createdAt)}</p></div><div className="text-right"><p className="tabular font-extrabold text-ink">{formatCurrency(item.approvedRefundAmount ?? item.proposedRefundAmount)}</p><Badge tone={item.status === 'SETTLED' || item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'danger' : 'warning'}>{item.status.replace(/_/g, ' ')}</Badge></div></CardBody></Card>
        ))}</div>
      ) : <Card><EmptyState icon={<FileText className="h-6 w-6" />} title="No withdrawal requests" description="Withdrawal requests for your groups will appear here." /></Card>}
    </div>
  );
}
