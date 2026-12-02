'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Plus, Search, Ticket, Users } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, EmptyState, Field, Input, LoadingState, ProgressBar, Tabs, useToast } from '@/components/ui';
import { GROUP_STATUS_LABEL } from '@/lib/constants';
import { percent } from '@/lib/utils';
import type { Entitlement, Group } from '@/types';

export default function GroupsPage() {
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const queryClient = useQueryClient();
  const { push } = useToast();
  const groups = useQuery({ queryKey: ['groups', filter], queryFn: async () => (await api.get<Group[]>(`/groups?filter=${filter}`)).data ?? [] });
  const entitlement = useQuery({ queryKey: ['entitlement'], queryFn: async () => (await api.get<Entitlement>('/entitlements/me')).data });

  const filtered = groups.data?.filter((group) => group.name.toLowerCase().includes(search.toLowerCase())) ?? [];

  const join = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return;
    setJoining(true);
    const response = await api.post('/groups/join', { groupCode: code });
    setJoining(false);
    if (!response.success) { push({ title: 'Unable to join', description: response.message, variant: 'error' }); return; }
    push({ title: 'Group joined', description: 'You can now view the group.', variant: 'success' });
    setCode('');
    queryClient.invalidateQueries({ queryKey: ['groups'] });
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-extrabold tracking-tight text-ink">My groups</h1><p className="mt-1 text-sm text-muted">Groups you organise and groups you have joined.</p></div>
        <Link href="/groups/new"><Button><Plus className="h-4 w-4" />Create a group</Button></Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Tabs tabs={[{ id: 'ALL', label: 'All groups' }, { id: 'ORGANISER', label: 'I organise' }, { id: 'MEMBER', label: 'I belong to' }, { id: 'ACTIVE', label: 'Active' }, { id: 'COMPLETED', label: 'Completed' }]} active={filter} onChange={setFilter} />
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-white px-3"><Search className="h-4 w-4 text-muted" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search groups" className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-muted/70" /></div>
        </div>
        <Card className="h-fit p-5">
          <div className="flex items-center gap-2"><Ticket className="h-5 w-5 text-brand-500" /><h2 className="font-bold text-ink">Join with a group code</h2></div>
          <p className="mt-1.5 text-xs text-muted">Ask the organiser for their code.</p>
          <form onSubmit={join} className="mt-3 flex gap-2"><Input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="ADS-ABC123" /><Button type="submit" loading={joining}>Join</Button></form>
        </Card>
      </div>

      {entitlement.data?.status === 'AVAILABLE' && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-brand-500/30 bg-brand-50 p-5">
          <div><p className="font-bold text-brand-800">Your free Starter activation is available</p><p className="mt-1 text-sm text-brand-700">Activate one group for up to 10 members at no cost. It is used once and cannot be restored.</p></div>
          <Link href="/groups/new"><Button size="sm">Use free activation</Button></Link>
        </Card>
      )}

      {groups.isLoading ? <LoadingState /> : filtered.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((group) => (
            <Link key={group.id} href={`/groups/${group.id}`} className="group">
              <Card className="h-full p-5 transition group-hover:-translate-y-0.5 group-hover:border-brand-500 group-hover:shadow-md">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate font-extrabold text-ink">{group.name}</h2><p className="mt-1 text-xs text-muted">{group.groupType === 'ROTATIONAL' ? 'Rotational Adashi' : 'Target-Based Adashi'}</p></div><Badge tone={group.myRole === 'ORGANISER' ? 'brand' : 'neutral'}>{group.myRole}</Badge></div>
                <p className="mt-3 line-clamp-2 min-h-10 text-sm text-muted">{group.description || 'No description'}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-muted"><span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{group.memberCount}/{group.memberLimit}</span><Badge tone={group.status === 'ACTIVE' ? 'success' : group.status === 'COMPLETED' ? 'info' : 'neutral'}>{GROUP_STATUS_LABEL[group.status]}</Badge></div>
                <div className="mt-3"><ProgressBar value={group.status === 'COMPLETED' ? 100 : group.activeRoundNumber ? 40 : 10} /></div>
                <p className="mt-4 flex items-center gap-1 text-xs font-bold text-brand-600 group-hover:underline">Open group <ArrowRight className="h-3.5 w-3.5" /></p>
              </Card>
            </Link>
          ))}
        </div>
      ) : <Card><EmptyState icon={<Users className="h-6 w-6" />} title="No groups found" description="Create a group, join one with a code, or change your filters." action={<Link href="/groups/new"><Button>Create a group</Button></Link>} /></Card>}
    </div>
  );
}
