'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, Settings as SettingsIcon } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, Field, Input, LoadingState, Select, useToast } from '@/components/ui';

type PlatformSettings = { platformName: string; supportEmail: string; defaultCurrency: string; maintenanceMode: boolean };

export default function AdminSettingsPage() {
  const settings = useQuery({ queryKey: ['admin', 'settings'], queryFn: async () => (await api.get<PlatformSettings>('/admin/settings')).data });

  if (settings.isLoading) return <LoadingState label="Loading platform settings…" />;
  if (!settings.data) return <Card><EmptyState title="Settings unavailable" description="Platform settings could not be loaded." /></Card>;

  return <SettingsView key={settings.data.platformName + settings.data.supportEmail} initial={settings.data} />;
}

function SettingsView({ initial }: { initial: PlatformSettings }) {
  const queryClient = useQueryClient();
  const { push } = useToast();
  const [form, setForm] = React.useState<PlatformSettings>(initial);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const save = useMutation({
    mutationFn: (body: PlatformSettings) => api.patch<PlatformSettings>('/admin/settings', body),
    onSuccess: (response) => { queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] }); setConfirmOpen(false); push({ title: 'Settings saved', description: response.message ?? 'Changes were recorded in the audit log.', variant: 'success' }); },
    onError: () => push({ title: 'Unable to save settings', description: 'Check your permissions and try again.', variant: 'error' }),
  });

  const changed = form.platformName !== initial.platformName || form.supportEmail !== initial.supportEmail || form.defaultCurrency !== initial.defaultCurrency || form.maintenanceMode !== initial.maintenanceMode;

  const submit = () => {
    if (!form.platformName.trim() || !form.supportEmail.trim()) { push({ title: 'Required fields missing', description: 'Provide a platform name and support email.', variant: 'error' }); return; }
    setConfirmOpen(true);
  };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <p className="text-sm font-semibold text-brand-600">Admin portal · Configuration</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">Platform settings</h1>
        <p className="mt-1 text-sm text-muted">Manage platform identity, support contact and maintenance state.</p>
      </div>

      <Card className="flex items-start gap-3 border-info/30 bg-blue-50 p-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" />
        <p className="text-sm text-ink"><strong>Confirmation required.</strong> Every change is reviewed before saving and written to the immutable audit log.</p>
      </Card>

      <Card>
        <CardHeader title="General" subtitle="Applies across the whole platform" />
        <CardBody className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Platform name" required><Input value={form.platformName} onChange={(event) => setForm((current) => ({ ...current, platformName: event.target.value }))} placeholder="Adashi" /></Field>
            <Field label="Support email" required><Input type="email" value={form.supportEmail} onChange={(event) => setForm((current) => ({ ...current, supportEmail: event.target.value }))} placeholder="support@adashi.com" /></Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Default currency"><Select value={form.defaultCurrency} onChange={(event) => setForm((current) => ({ ...current, defaultCurrency: event.target.value }))}><option value="NGN">NGN — Nigerian Naira</option><option value="USD">USD — US Dollar</option></Select></Field>
            <div className="flex items-end"><label className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3"><span><span className="block text-sm font-semibold text-ink">Maintenance mode</span><span className="block text-xs text-muted">Temporarily pause non-essential access.</span></span><input type="checkbox" checked={form.maintenanceMode} onChange={(event) => setForm((current) => ({ ...current, maintenanceMode: event.target.checked }))} className="h-5 w-5 accent-brand-500" /></label></div>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <Button loading={save.isPending} disabled={!changed} onClick={submit}><SettingsIcon className="h-4 w-4" />Save changes</Button>
            {!changed && <span className="text-xs text-muted">No unsaved changes</span>}
          </div>
        </CardBody>
      </Card>

      <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={() => save.mutate(form)} loading={save.isPending}
        title="Confirm settings changes" description="These changes apply platform-wide and will be recorded in the audit log." confirmLabel="Save settings">
        <div className="space-y-2 rounded-xl bg-canvas p-3 text-sm">
          <p><span className="text-muted">Platform name:</span> <strong className="text-ink">{form.platformName || '—'}</strong></p>
          <p><span className="text-muted">Support email:</span> <strong className="text-ink">{form.supportEmail || '—'}</strong></p>
          <p><span className="text-muted">Default currency:</span> <strong className="text-ink">{form.defaultCurrency}</strong></p>
          <p><span className="text-muted">Maintenance mode:</span> <strong className="text-ink">{form.maintenanceMode ? 'On' : 'Off'}</strong></p>
        </div>
      </ConfirmDialog>
    </div>
  );
}
