'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle, ArrowRight, Bell, CalendarClock, CheckCircle2, CircleDollarSign,
  Clock3, CreditCard, Plus, ReceiptText, Users, Wallet,
} from 'lucide-react';
import { api } from '@/lib/api/client';
import { useAuth } from '@/providers/providers';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, LoadingState, ProgressBar, StatCard, ContributionStatusBadge, PayoutStatusBadge } from '@/components/ui';
import { formatCurrency, formatDate, timeAgo, percent } from '@/lib/utils';
import { GROUP_STATUS_LABEL } from '@/lib/constants';
import type { DashboardSummary, Group, NotificationItem, Payout, ContributionCycle } from '@/types';

export default function DashboardPage() {
  const { user } = useAuth();
  const summary = useQuery({ queryKey: ['dashboard'], queryFn: async () => (await api.get<DashboardSummary>('/reports/dashboard')).data });
  const groups = useQuery({ queryKey: ['groups'], queryFn: async () => (await api.get<Group[]>('/groups')).data ?? [] });
  const notifications = useQuery({ queryKey: ['notifications'], queryFn: async () => (await api.get<NotificationItem[]>('/notifications?limit=5')).data ?? [] });
  const payouts = useQuery({ queryKey: ['payouts'], queryFn: async () => (await api.get<Payout[]>('/payouts?limit=20')).data ?? [] });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: async () => (await api.get<ContributionCycle[]>('/rounds/r-unity-1/cycles')).data ?? [], retry: false });

  if (summary.isLoading || groups.isLoading) return <LoadingState label="Loading your dashboard…" />;
  const data = summary.data;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm text-muted">{greeting}, {user?.firstName}</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Your dashboard</h1><p className="mt-1 text-sm text-muted">A clear view of every group you organise or belong to.</p></div>
        <Link href="/groups/new"><Button><Plus className="h-4 w-4" />Create a group</Button></Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Groups I organise" value={data?.organiserGroupsCount ?? 0} hint={`${data?.memberGroupsCount ?? 0} joined as member`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Verified contributions" value={formatCurrency(data?.totalVerifiedContributions ?? '0', { compact: true })} hint="From authorised records" icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
        <StatCard label="My verified savings" value={formatCurrency(data?.verifiedContributions ?? '0', { compact: true })} hint="Across your groups" icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Awaiting confirmation" value={data?.pendingConfirmations ?? 0} hint="Payouts sent to members" icon={<Clock3 className="h-5 w-5" />} tone="warning" />
      </div>

      {(data?.pendingConfirmations ?? 0) > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-gold-400/50 bg-gold-100/60 p-5">
          <div className="flex items-start gap-3"><AlertCircle className="mt-0.5 h-5 w-5 text-gold-500" /><div><p className="font-bold text-ink">Payouts waiting for confirmation</p><p className="mt-1 text-sm text-muted">Check your payouts and follow up with beneficiaries as needed.</p></div></div>
          <Link href="/groups?filter=ACTIVE"><Button variant="secondary" size="sm">Review payouts <ArrowRight className="h-4 w-4" /></Button></Link>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="My groups" subtitle="Switch between organiser and member contexts" action={<Link href="/groups" className="text-sm font-bold text-brand-600 hover:underline">View all</Link>} />
            {groups.data?.length ? (
              <div className="grid gap-3 p-5 sm:grid-cols-2">
                {groups.data.slice(0, 4).map((group) => {
                  const verified = group.id === 'g-unity' ? 350000 : group.id === 'g-family' ? 640000 : 0;
                  const target = group.groupType === 'TARGET_BASED' ? 1000000 : 500000;
                  return (
                    <Link key={group.id} href={`/groups/${group.id}`} className="group rounded-xl border border-line p-4 transition hover:border-brand-500 hover:shadow-sm">
                      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-bold text-ink">{group.name}</p><p className="mt-0.5 text-xs text-muted">{group.groupType === 'ROTATIONAL' ? 'Rotational' : 'Target-based'} · {group.memberCount} members</p></div><Badge tone={group.myRole === 'ORGANISER' ? 'brand' : 'neutral'}>{group.myRole === 'ORGANISER' ? 'Organiser' : 'Member'}</Badge></div>
                      <div className="mt-4 flex items-center justify-between text-xs text-muted"><span>{GROUP_STATUS_LABEL[group.status]}</span><span className="font-semibold text-ink">Round {group.activeRoundNumber ?? '—'}</span></div>
                      <div className="mt-2"><ProgressBar value={percent(verified, target)} /></div>
                      <p className="mt-3 flex items-center gap-1 text-xs font-bold text-brand-600 group-hover:underline">Open group <ArrowRight className="h-3.5 w-3.5" /></p>
                    </Link>
                  );
                })}
              </div>
            ) : <EmptyState title="You haven't joined or created a group yet." action={<Link href="/groups/new"><Button>Create your first group</Button></Link>} />}
          </Card>

          <Card>
            <CardHeader title="Recent activity" subtitle="Latest contribution and payout updates" action={<Link href="/notifications" className="text-sm font-bold text-brand-600 hover:underline">All activity</Link>} />
            <CardBody className="space-y-1">
              {notifications.data?.length ? notifications.data.map((item) => (
                <Link key={item.id} href={item.referenceType === 'payout' ? `/payouts/${item.referenceId}` : '/notifications'} className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-canvas">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.isRead ? 'bg-line' : 'bg-brand-500'}`} />
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{item.title}</p><p className="truncate text-xs text-muted">{item.message}</p></div>
                  <span className="shrink-0 text-xs text-muted">{timeAgo(item.createdAt)}</span>
                </Link>
              )) : <EmptyState title="No recent activity" description="Updates from your groups will appear here." />}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="At a glance" />
            <CardBody className="space-y-3">
              {[
                { icon: Wallet, label: 'Outstanding contributions', value: formatCurrency(data?.outstandingContributions ?? '0', { compact: true }) },
                { icon: CircleDollarSign, label: 'Expected payout', value: formatCurrency(data?.expectedPayout ?? '0', { compact: true }) },
                { icon: CalendarClock, label: 'Next deadline', value: formatDate(data?.upcomingDeadline) },
                { icon: Bell, label: 'Unread notifications', value: String(data?.unreadNotifications ?? 0) },
              ].map((item) => <div key={item.label} className="flex items-center gap-3 rounded-xl bg-canvas p-3"><item.icon className="h-4 w-4 text-brand-500" /><div className="min-w-0 flex-1"><p className="text-xs text-muted">{item.label}</p><p className="tabular truncate text-sm font-bold text-ink">{item.value}</p></div></div>)}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Payouts needing attention" />
            <CardBody className="space-y-2">
              {payouts.data?.filter((item) => item.status === 'SENT').slice(0, 3).map((payout) => (
                <Link key={payout.id} href={`/payouts/${payout.id}`} className="block rounded-xl border border-line p-3 hover:border-brand-500">
                  <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-bold text-ink">{payout.beneficiaryName}</span><PayoutStatusBadge status={payout.status} /></div>
                  <p className="tabular mt-1 text-sm font-semibold text-muted">{formatCurrency(payout.amount)}</p>
                </Link>
              ))}
              {!payouts.data?.some((item) => item.status === 'SENT') && <p className="py-4 text-center text-sm text-muted">Nothing needs attention right now.</p>}
              <Link href="/receipts" className="flex items-center justify-center gap-2 rounded-xl bg-brand-50 py-2.5 text-sm font-bold text-brand-700"><ReceiptText className="h-4 w-4" />View receipts</Link>
            </CardBody>
          </Card>
          {cycles.data?.[0] && (
            <Card><CardHeader title="Current cycle" subtitle={cycles.data[0].beneficiaryName} /><CardBody><p className="text-xs text-muted">Contributions due by</p><p className="mt-1 font-bold text-ink">{formatDate(cycles.data[0].dueDate)}</p><div className="mt-3"><ContributionStatusBadge status="EXPECTED" /></div></CardBody></Card>
          )}
        </div>
      </div>
    </div>
  );
}
