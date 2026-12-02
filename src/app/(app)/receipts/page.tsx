'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Printer, ReceiptText } from 'lucide-react';
import { api } from '@/lib/api/client';
import { Badge, Button, Card, CardBody, CardHeader, Dialog, EmptyState, LoadingState, useToast } from '@/components/ui';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import type { Payout } from '@/types';

type ReceiptView = {
  id: string; receiptNumber: string; status: string; generatedAt?: string; currentStatus?: string;
  payoutId: string; beneficiaryName: string; groupName?: string; roundNumber?: number;
  amount: string; paymentReference?: string; paymentMethod?: string; sentAt?: string; confirmedAt?: string;
};

export default function ReceiptsPage() {
  return <Suspense fallback={<div className="py-12 text-center text-sm text-muted">Loading receipts…</div>}><ReceiptsList /></Suspense>;
}

function ReceiptsList() {
  const params = useSearchParams();
  const focusId = params.get('payoutId');
  const { push } = useToast();
  const [selected, setSelected] = useState<ReceiptView | null>(null);
  const [downloading, setDownloading] = useState(false);
  const receipts = useQuery({ queryKey: ['receipts'], queryFn: async () => (await api.get<ReceiptView[]>('/receipts/my?limit=50')).data ?? [] });

  const download = async (receipt: ReceiptView) => {
    setDownloading(true);
    const response = await api.get<{ status: string; filename: string }>(`/receipts/${receipt.id}/download`);
    setDownloading(false);
    if (!response.success) { push({ title: 'Receipt not ready', description: response.message, variant: 'error' }); return; }
    push({ title: 'Receipt ready', description: 'Use Print and choose “Save as PDF”.', variant: 'success' });
    window.print();
  };

  return (
    <div className="space-y-5 animate-in">
      <div><h1 className="text-2xl font-extrabold tracking-tight text-ink">Receipts</h1><p className="mt-1 text-sm text-muted">Payout records available to you. A receipt records what was reported as sent — it is not independent proof of bank settlement.</p></div>
      {receipts.isLoading ? <LoadingState /> : receipts.data?.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {receipts.data.map((receipt) => (
            <Card key={receipt.id} className={focusId === receipt.payoutId ? 'ring-2 ring-brand-500' : ''}>
              <CardBody>
                <div className="flex items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><ReceiptText className="h-5 w-5" /></span><div><p className="font-bold text-ink">{receipt.receiptNumber}</p><p className="text-xs text-muted">{receipt.groupName} · Round {receipt.roundNumber ?? '—'}</p></div></div><Badge tone={receipt.status === 'AVAILABLE' ? 'success' : 'warning'}>{receipt.status === 'AVAILABLE' ? 'Available' : 'Generating'}</Badge></div>
                <div className="mt-4 flex items-end justify-between gap-3"><div><p className="text-xs text-muted">Beneficiary</p><p className="text-sm font-bold text-ink">{receipt.beneficiaryName}</p></div><p className="tabular text-lg font-extrabold text-ink">{formatCurrency(receipt.amount)}</p></div>
                <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setSelected(receipt)}>View receipt</Button><Button size="sm" onClick={() => download(receipt)} loading={downloading} disabled={receipt.status !== 'AVAILABLE'}><Download className="h-4 w-4" />Download</Button></div>
              </CardBody>
            </Card>
          ))}
        </div>
      ) : <Card><EmptyState icon={<FileText className="h-6 w-6" />} title="No receipts available" description="Receipts are created when an organiser marks a payout as sent." action={<Link href="/dashboard"><Button>Back to dashboard</Button></Link>} /></Card>}

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} title="Payout receipt" description={selected?.receiptNumber} size="lg"
        footer={<><Button variant="outline" onClick={() => setSelected(null)}>Close</Button><Button onClick={() => selected && download(selected)} loading={downloading}><Printer className="h-4 w-4" />Print / save as PDF</Button></>}>
        {selected && (
          <div className="printable rounded-xl border border-line p-5">
            <div className="flex items-start justify-between border-b border-line pb-4"><div><p className="text-xl font-extrabold text-brand-600">Adashi</p><p className="text-xs text-muted">Payout record</p></div><div className="text-right"><p className="font-bold text-ink">{selected.receiptNumber}</p><p className="text-xs text-muted">{formatDateTime(selected.generatedAt)}</p></div></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                ['Group', selected.groupName ?? '—'], ['Round', String(selected.roundNumber ?? '—')],
                ['Beneficiary', selected.beneficiaryName], ['Amount', formatCurrency(selected.amount)],
                ['Payment method', (selected.paymentMethod ?? '—').replace('_', ' ')], ['Transfer reference', selected.paymentReference ?? '—'],
                ['Marked sent', formatDateTime(selected.sentAt)], ['Confirmation', formatDateTime(selected.confirmedAt)],
                ['Current status', selected.currentStatus ?? selected.status], ['Confirmation method', selected.confirmedAt ? 'Recorded on receipt' : 'Awaiting confirmation'],
              ].map(([label, value]) => <div key={label}><p className="text-xs text-muted">{label}</p><p className="mt-0.5 text-sm font-bold text-ink">{value}</p></div>)}
            </div>
            <p className="mt-6 border-t border-line pt-4 text-xs leading-relaxed text-muted">This receipt records that the organiser reported the payout as sent. It is not independent proof of bank settlement. Confirmation status shows who acknowledged receipt and when.</p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
