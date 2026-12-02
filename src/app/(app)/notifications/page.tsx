'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, CreditCard, FileText, Info, Users, Wallet } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, EmptyState, LoadingState, Tabs, useToast } from '@/components/ui';
import { formatDateTime, timeAgo } from '@/lib/utils';
import type { NotificationItem } from '@/types';

const categoryIcon = { GROUP: Users, CONTRIBUTION: Wallet, PAYOUT: CreditCard, WITHDRAWAL: FileText, REFUND: FileText, SYSTEM: Info, BILLING: CreditCard } as const;

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [filter, setFilter] = useState('ALL');
  const notifications = useQuery({ queryKey: ['notifications'], queryFn: async () => (await api.get<NotificationItem[]>('/notifications?limit=100')).data ?? [] });
  const filtered = notifications.data?.filter((item) => filter === 'ALL' || !item.isRead) ?? [];

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
  const markAll = async () => {
    const response = await api.patch('/notifications/read-all');
    if (!response.success) { push({ title: 'Unable to update notifications', description: response.message, variant: 'error' }); return; }
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    push({ title: 'All notifications marked as read', variant: 'success' });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-extrabold tracking-tight text-ink">Notifications</h1><p className="mt-1 text-sm text-muted">Updates from your groups and account. Notifications are not evidence that a payment was made.</p></div><Button variant="outline" size="sm" onClick={markAll}><CheckCheck className="h-4 w-4" />Mark all as read</Button></div>

      <Card>
        <Tabs tabs={[{ id: 'ALL', label: 'All' }, { id: 'UNREAD', label: 'Unread' }]} active={filter} onChange={setFilter} />
        {notifications.isLoading ? <LoadingState /> : filtered.length ? (
          <div className="divide-y divide-line">
            {filtered.map((item) => {
              const Icon = categoryIcon[item.category] ?? Bell;
              return (
                <button key={item.id} onClick={() => !item.isRead && markRead(item.id)} className={`flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-canvas ${item.isRead ? '' : 'bg-brand-50/40'}`}>
                  <span className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl ${item.isRead ? 'bg-navy-50 text-muted' : 'bg-brand-100 text-brand-700'}`}><Icon className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="font-bold text-ink">{item.title}</span>{!item.isRead && <Badge tone="brand">New</Badge>}</span><span className="mt-1 block text-sm text-muted">{item.message}</span><span className="mt-1.5 block text-xs text-muted">{timeAgo(item.createdAt)} · {formatDateTime(item.createdAt)}</span></span>
                  {item.referenceType === 'payout' && item.referenceId && <Link href={`/payouts/${item.referenceId}`} className="shrink-0 self-center text-xs font-bold text-brand-600 hover:underline">View payout</Link>}
                </button>
              );
            })}
          </div>
        ) : <EmptyState icon={<Bell className="h-6 w-6" />} title="No notifications yet" description="Updates from your groups will appear here." />}
      </Card>
    </div>
  );
}
