import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, Receipt, ShieldCheck } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, fmtDateTime, inr } from '../../lib/format';
import { Badge, Button, Card, DataState, ErrorNote, Field, Input, Modal, PageHeader, Pagination, PrintButton, Table } from '../../components/ui';
import type { Meta } from '../../lib/types';

export function SchoolWallet() {
  const qc = useQueryClient();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['school-wallet'],
    queryFn: () => api.get<{ wallet: { balancePaise: string | number }; transactions: any[] }>('/school/wallet'),
  });

  async function topup(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.post('/school/wallet/topup', { amountPaise: Math.round(Number(amount) * 100) });
      setAmount('');
      qc.invalidateQueries({ queryKey: ['school-wallet'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not add funds');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Hiring wallet" subtitle="Contact unlocks, placement fees and invoice payments are deducted from this wallet." />
      <DataState loading={isLoading} error={error}>
        {data?.data && (
          <>
            <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
              <Card className="p-6">
                <p className="text-sm text-ink-500">Available balance</p>
                <p className="mt-2 text-4xl font-semibold text-ink-900">{inr(data.data.wallet.balancePaise)}</p>
                <p className="mt-2 text-sm text-ink-500">Funds are used only for hiring activity. Top-ups are simulated in this demo.</p>
              </Card>
              <Card className="p-6">
                <h3 className="font-semibold text-ink-900">Add funds</h3>
                <form onSubmit={topup} className="mt-3 space-y-3">
                  {err && <ErrorNote>{err}</ErrorNote>}
                  <Field label="Amount (₹)">
                    <Input type="number" min={1} step="1" required value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </Field>
                  <Button type="submit" className="w-full" loading={busy}><Plus className="h-4 w-4" /> Top up (mock)</Button>
                </form>
              </Card>
            </div>
            <Card className="mt-5 p-5">
              <h3 className="font-semibold text-ink-900">Recent wallet activity</h3>
              <div className="mt-3">
                <DataState isEmpty={(data.data.transactions ?? []).length === 0} emptyText="No wallet activity yet">
                  <Table head={['Date', 'Type', 'Amount', 'Balance', 'Description']} toolbar={false}>
                    {(data.data.transactions ?? []).map((t: any) => (
                      <tr key={t.id}>
                        <td className="px-4 py-3 text-ink-500">{fmtDateTime(t.createdAt)}</td>
                        <td className="px-4 py-3"><Badge status={t.type}>{t.type}</Badge></td>
                        <td className={t.type === 'DEBIT' ? 'px-4 py-3 text-clay-600' : 'px-4 py-3 text-brand-600'}>
                          {t.type === 'DEBIT' ? '-' : '+'}{inr(t.amountPaise)}
                        </td>
                        <td className="px-4 py-3 text-ink-600">{inr(t.balanceAfterPaise)}</td>
                        <td className="px-4 py-3 text-ink-500">{t.description ?? '—'}</td>
                      </tr>
                    ))}
                  </Table>
                </DataState>
              </div>
            </Card>
          </>
        )}
      </DataState>
    </div>
  );
}

export function SchoolPlacements() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [payBusy, setPayBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['school-placements', page],
    queryFn: () => api.get<any[]>(`/school/placements${buildQuery({ page, limit: 10 })}`),
  });
  const agreements = useQuery({
    queryKey: ['school-agreements'],
    queryFn: () => api.get<any[]>('/school/agreements'),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;
  const accepted = (agreements.data?.data ?? []).some((a) => a.type === 'SCHOOL_TOS');

  async function acceptTerms() {
    await api.post('/school/agreements/accept', { type: 'SCHOOL_TOS', version: '2026-01' });
    agreements.refetch();
  }

  async function pay(invoiceId: string) {
    setErr(null);
    setPayBusy(invoiceId);
    try {
      await api.post(`/school/placements/invoices/${invoiceId}/pay`, {});
      qc.invalidateQueries({ queryKey: ['school-placements'] });
      qc.invalidateQueries({ queryKey: ['school-wallet'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not pay invoice');
    } finally {
      setPayBusy(null);
    }
  }

  return (
    <div>
      <PageHeader title="Placements" subtitle="Hires recorded from your vacancies and the placement fee invoices raised on them." actions={<PrintButton />} />
      {!accepted && (
        <Card className="mb-5 border-marigold-200 bg-marigold-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2 text-sm text-marigold-800">
              <ShieldCheck className="mt-0.5 h-4 w-4" />
              Accept the hiring terms to publish vacancies, unlock candidate contacts and record hires.
            </div>
            <Button onClick={acceptTerms}>Accept hiring terms</Button>
          </div>
        </Card>
      )}
      {err && <div className="mb-4"><ErrorNote>{err}</ErrorNote></div>}
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No placements recorded yet">
        <Table head={['Candidate', 'Role', 'CTC', 'Fee', 'Status', 'Candidate confirmation', 'Invoice', '']}>
          {(data?.data ?? []).map((p: any) => (
            <tr key={p.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{p.candidateName}<br /><span className="text-xs text-ink-400">{p.candidateEmail}</span></td>
              <td className="px-4 py-3 text-ink-600">{p.vacancy?.title ?? '—'}</td>
              <td className="px-4 py-3 text-ink-600">{p.annualCtcPaise ? inr(p.annualCtcPaise) : '—'}</td>
              <td className="px-4 py-3 text-ink-600">{inr(p.totalPaise)}</td>
              <td className="px-4 py-3"><Badge status={p.status} /></td>
              <td className="px-4 py-3">
                {p.candidateConfirmedAt ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700"><CheckCircle2 className="h-3.5 w-3.5" /> Confirmed</span>
                ) : (
                  <span className="text-xs text-ink-500">Awaiting candidate</span>
                )}
              </td>
              <td className="px-4 py-3">
                {p.invoice ? (
                  <div>
                    <Badge status={p.invoice.status} />
                    <p className="mt-1 text-xs text-ink-500">{inr(p.invoice.totalPaise)} {p.invoice.dueDate ? `· due ${fmtDate(p.invoice.dueDate)}` : ''}</p>
                  </div>
                ) : '—'}
              </td>
              <td className="px-4 py-3">
                {p.invoice && p.invoice.status !== 'PAID' && p.invoice.status !== 'CANCELLED' && (
                  <Button variant="secondary" loading={payBusy === p.invoice.id} onClick={() => pay(p.invoice.id)}>
                    <Receipt className="h-4 w-4" /> Pay from wallet
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}

