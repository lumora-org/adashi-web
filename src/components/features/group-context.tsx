'use client';

import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, Copy, Users } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, LoadingState, Tabs, useToast } from '@/components/ui';
import { GROUP_STATUS_LABEL } from '@/lib/constants';
import type { Group } from '@/types';

const tabsFor = (group: Group) => [
  { id: '', label: 'Overview' },
  { id: '/members', label: 'Members' },
  { id: '/contributions', label: 'Contributions' },
  { id: group.groupType === 'ROTATIONAL' ? '/cycles' : '/target', label: group.groupType === 'ROTATIONAL' ? 'Cycles' : 'Target' },
  { id: '/payouts', label: 'Payouts' },
  { id: '/rounds', label: 'Rounds' },
  { id: '/withdraw', label: group.myRole === 'ORGANISER' ? 'Withdrawals' : 'Withdraw' },
  { id: '/reports', label: 'Reports' },
];

export function GroupSubLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ groupId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const base = `/groups/${params.groupId}`;
  const { push } = useToast();
  const query = useQuery({ queryKey: ['group', params.groupId], queryFn: async () => (await api.get<Group>(`/groups/${params.groupId}`)).data });

  if (query.isLoading) return <LoadingState label="Loading group…" />;
  if (!query.data) return <div className="py-12 text-center text-sm text-muted">Group not found or you no longer have access.</div>;
  const group = query.data;
  const current = pathname.replace(base, '');

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/groups" className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-brand-600"><ArrowLeft className="h-3.5 w-3.5" />All groups</Link>
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-extrabold tracking-tight text-ink">{group.name}</h1><Badge tone={group.myRole === 'ORGANISER' ? 'brand' : 'neutral'}>{group.myRole === 'ORGANISER' ? 'Organiser' : 'Member'}</Badge><Badge tone={group.status === 'ACTIVE' ? 'success' : 'neutral'}>{GROUP_STATUS_LABEL[group.status]}</Badge></div>
          <p className="mt-1.5 text-sm text-muted">{group.description || 'No description provided.'} · {group.groupType === 'ROTATIONAL' ? 'Rotational Adashi' : 'Target-Based Adashi'} · {group.memberCount} members</p>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted"><span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{group.memberCount} of {group.memberLimit} members</span>{group.activeRoundNumber && <span className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" />Round {group.activeRoundNumber} in progress</span>}<button onClick={() => { navigator.clipboard?.writeText(group.groupCode); push({ title: 'Group code copied', description: group.groupCode, variant: 'success' }); }} className="flex items-center gap-1.5 font-semibold text-brand-600 hover:underline"><Copy className="h-3.5 w-3.5" />{group.groupCode}</button></div>
        </div>
        {group.myRole === 'ORGANISER' && group.status === 'COMPLETED' && <Link href={`/groups/${group.id}/rounds`}><Button variant="outline" size="sm">Start a new round</Button></Link>}
      </div>
      <Tabs tabs={tabsFor(group)} active={current} onChange={(id) => router.push(`${base}${id}`)} />
      {children}
    </div>
  );
}
