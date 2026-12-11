import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Receipt, Wallet } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { Badge, Button, Card, DataState, ErrorNote, Field, Input, Modal, PageHeader, Pagination, PrintButton, Select, StatCard, Table, Textarea } from '../../components/ui';
import type { Meta } from '../../lib/types';

export function AdminPlacements() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [rule, setRule] = useState({ scope: 'GLOBAL', type: 'FIXED', flat: '5000', rate: '5', gst: true });
  const placements = useQuery({
    queryKey: ['admin-placements', page],
    queryFn: () => api.get<any[]>(`/admin/placements${buildQuery({ page, limit: 15 })}`),
  });
  const summary = useQuery({ queryKey: ['admin-placement-summary'], queryFn: () => api.get<any>('/admin/placements/summary') });
  const rules = useQuery({ queryKey: ['admin-fee-rules'], queryFn: () => api.get<any[]>('/admin/placement-fee-rules') });
  const meta = (placements.data?.meta ?? { page: 1, limit: 15, total: 0 }) as Meta;

  async function createRule(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.post('/admin/placement-fee-rules', {
        scope: rule.scope,
        type: rule.type,
        flatPaise: rule.type === 'FIXED' ? Math.round(Number(rule.flat) * 100) : null,
        rateBps: rule.type === 'PERCENT_CTC' ? Math.round(Number(rule.rate) * 100) : 0,
        gstOnFee: rule.gst,
      });
      setRuleOpen(false);
      qc.invalidateQueries({ queryKey: ['admin-fee-rules'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create fee rule');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Placement centre"
        subtitle="Placement fees, school wallets, hiring risk and candidate confirmations."
        actions={<><PrintButton /><Button onClick={() => setRuleOpen(true)}><Plus className="h-4 w-4" /> Fee rule</Button></>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total placements" value={summary.data?.data?.total ?? 0} icon={<Receipt className="h-5 w-5" />} />
        <StatCard label="Fee collected" value={inr(summary.data?.data?.fees?.feePaise)} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="GST collected" value={inr(summary.data?.data?.fees?.gstPaise)} />
        <StatCard label="Unpaid invoices" value={`${summary.data?.data?.unpaid?.count ?? 0} · ${inr(summary.data?.data?.unpaid?.amountPaise)}`} icon={<AlertTriangle className="h-5 w-5" />} />
      </div>
      <Card className="mt-5 p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-ink-900">Active fee rules</h3>
        </div>
        <div className="mt-3">
          <DataState loading={rules.isLoading} error={rules.error} isEmpty={(rules.data?.data ?? []).length === 0} emptyText="No fee rules configured">
            <Table head={['Scope', 'Type', 'Fee', 'Rate', 'GST', 'Status', 'Effective']}>
              {(rules.data?.data ?? []).map((r: any) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 text-ink-600">{r.scope}{r.category ? ` · ${r.category}` : ''}</td>
                  <td className="px-4 py-3 text-ink-600">{r.type}</td>
                  <td className="px-4 py-3 text-ink-600">{r.flatPaise != null ? inr(r.flatPaise) : '—'}</td>
                  <td className="px-4 py-3 text-ink-600">{r.rateBps ? `${r.rateBps / 100}% CTC` : '—'}</td>
                  <td className="px-4 py-3 text-ink-600">{r.gstOnFee ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3"><Badge status={r.status} /></td>
                  <td className="px-4 py-3 text-ink-500">{fmtDate(r.effectiveFrom)}</td>
                </tr>
              ))}
            </Table>
          </DataState>
        </div>
      </Card>
      <div className="mt-5">
        <DataState loading={placements.isLoading} error={placements.error} isEmpty={!placements.isLoading && (placements.data?.data ?? []).length === 0} emptyText="No placements recorded">
          <Table head={['School', 'Candidate', 'Role', 'CTC', 'Fee + GST', 'Status', 'Invoice', 'Offer']}>
            {(placements.data?.data ?? []).map((p: any) => (
              <tr key={p.id} className="hover:bg-ink-50">
                <td className="px-4 py-3 text-ink-600">{p.school?.name ?? '—'}</td>
                <td className="px-4 py-3 font-medium text-ink-700">{p.candidateName}<br /><span className="text-xs text-ink-400">{p.candidateEmail}</span></td>
                <td className="px-4 py-3 text-ink-600">{p.vacancy?.title ?? '—'}</td>
                <td className="px-4 py-3 text-ink-600">{p.annualCtcPaise ? inr(p.annualCtcPaise) : '—'}</td>
                <td className="px-4 py-3 text-ink-600">{inr(p.totalPaise)}</td>
                <td className="px-4 py-3"><Badge status={p.status} /></td>
                <td className="px-4 py-3">{p.invoice ? <Badge status={p.invoice.status} /> : '—'}</td>
                <td className="px-4 py-3">{p.offerLetterUrl ? <a href={p.offerLetterUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-brand-700 hover:underline">Open</a> : '—'}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
        </DataState>
      </div>

      <Modal open={ruleOpen} onClose={() => setRuleOpen(false)} title="Create placement fee rule" footer={<><Button variant="secondary" onClick={() => setRuleOpen(false)}>Cancel</Button><Button form="rule-form" type="submit" loading={busy}>Create</Button></>}>
        <form id="rule-form" onSubmit={createRule} className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <Field label="Scope">
            <Select value={rule.scope} onChange={(e) => setRule((r) => ({ ...r, scope: e.target.value }))}>
              <option value="GLOBAL">Global</option>
              <option value="CATEGORY">Category</option>
              <option value="SCHOOL">School</option>
            </Select>
          </Field>
          <Field label="Fee type">
            <Select value={rule.type} onChange={(e) => setRule((r) => ({ ...r, type: e.target.value }))}>
              <option value="FIXED">Fixed amount</option>
              <option value="PERCENT_CTC">Percent of CTC</option>
            </Select>
          </Field>
          {rule.type === 'FIXED' ? (
            <Field label="Fee (₹)"><Input type="number" min={0} required value={rule.flat} onChange={(e) => setRule((r) => ({ ...r, flat: e.target.value }))} /></Field>
          ) : (
            <Field label="Rate (% of annual CTC)"><Input type="number" min={0} step="0.01" required value={rule.rate} onChange={(e) => setRule((r) => ({ ...r, rate: e.target.value }))} /></Field>
          )}
          <label className="flex items-center gap-2 text-sm text-ink-600"><input type="checkbox" checked={rule.gst} onChange={(e) => setRule((r) => ({ ...r, gst: e.target.checked }))} /> Apply GST on placement fee</label>
        </form>
      </Modal>
    </div>
  );
}

export function AdminRiskFlags() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<any | null>(null);
  const [status, setStatus] = useState('REVIEWING');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const flags = useQuery({
    queryKey: ['admin-risk-flags', page],
    queryFn: () => api.get<any[]>(`/admin/risk-flags${buildQuery({ page, limit: 15 })}`),
  });
  const logs = useQuery({ queryKey: ['admin-message-logs'], queryFn: () => api.get<any[]>('/admin/message-scan-logs?limit=10') });
  const meta = (flags.data?.meta ?? { page: 1, limit: 15, total: 0 }) as Meta;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    try {
      await api.patch(`/admin/risk-flags/${selected.id}`, { status, resolutionNote: note || undefined });
      setSelected(null);
      setNote('');
      qc.invalidateQueries({ queryKey: ['admin-risk-flags'] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Hiring risk" subtitle="Contact-sharing attempts, duplicate hires and candidate-reported discrepancies." />
      <DataState loading={flags.isLoading} error={flags.error} isEmpty={!flags.isLoading && (flags.data?.data ?? []).length === 0} emptyText="No risk flags">
        <Table head={['Created', 'Type', 'Severity', 'School', 'Details', 'Status', '']}>
          {(flags.data?.data ?? []).map((f: any) => (
            <tr key={f.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 text-ink-500">{fmtDate(f.createdAt)}</td>
              <td className="px-4 py-3 font-medium text-ink-700">{f.type?.replace(/_/g, ' ')}</td>
              <td className="px-4 py-3"><Badge status={f.severity}>{f.severity}</Badge></td>
              <td className="px-4 py-3 text-ink-600">{f.school?.name ?? '—'}</td>
              <td className="max-w-md px-4 py-3 text-ink-600">
                <p>{f.title}</p>
                {f.details && <p className="mt-1 break-words text-xs text-ink-400">{JSON.stringify(f.details)}</p>}
              </td>
              <td className="px-4 py-3"><Badge status={f.status} /></td>
              <td className="px-4 py-3">
                <Button variant="ghost" onClick={() => { setSelected(f); setStatus(f.status === 'OPEN' ? 'REVIEWING' : f.status); }}>Review</Button>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
      <Card className="mt-5 p-5">
        <h3 className="font-semibold text-ink-900">Recent contact scan logs</h3>
        <div className="mt-3">
          <DataState loading={logs.isLoading} error={logs.error} isEmpty={(logs.data?.data ?? []).length === 0} emptyText="No contact attempts logged">
            <Table head={['Date', 'Matched', 'Action', 'Sender']} toolbar={false}>
              {(logs.data?.data ?? []).map((l: any) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 text-ink-500">{fmtDate(l.createdAt)}</td>
                  <td className="px-4 py-3 text-ink-600">{l.matched}</td>
                  <td className="px-4 py-3 text-ink-600">{l.action}</td>
                  <td className="px-4 py-3 text-ink-500">{l.userId ?? '—'}</td>
                </tr>
              ))}
            </Table>
          </DataState>
        </div>
      </Card>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Resolve risk flag" footer={<><Button variant="secondary" onClick={() => setSelected(null)}>Cancel</Button><Button form="risk-form" type="submit" loading={busy}>Save</Button></>}>
        <form id="risk-form" onSubmit={save} className="space-y-3">
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {['OPEN', 'REVIEWING', 'RESOLVED', 'DISMISSED'].map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Resolution note"><Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </form>
      </Modal>
    </div>
  );
}

export function AdminSchoolWallets() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<any | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const wallets = useQuery({
    queryKey: ['admin-school-wallets', page],
    queryFn: () => api.get<any[]>(`/admin/school-wallets${buildQuery({ page, limit: 15 })}`),
  });
  const meta = (wallets.data?.meta ?? { page: 1, limit: 15, total: 0 }) as Meta;

  async function adjust(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErr(null);
    setBusy(true);
    try {
      await api.post(`/admin/school-wallets/${selected.schoolId}/adjust`, {
        amountPaise: Math.round(Number(amount) * 100),
        reason,
      });
      setSelected(null);
      setAmount('');
      setReason('');
      qc.invalidateQueries({ queryKey: ['admin-school-wallets'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not adjust wallet');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="School wallets" subtitle="Prepaid balances used for contact unlocks, placement fees and invoices." />
      <DataState loading={wallets.isLoading} error={wallets.error} isEmpty={!wallets.isLoading && (wallets.data?.data ?? []).length === 0} emptyText="No school wallets">
        <Table head={['School', 'Balance', 'Adjustment', 'Updated']}>
          {(wallets.data?.data ?? []).map((w: any) => (
            <tr key={w.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{w.school?.name ?? w.schoolId}</td>
              <td className="px-4 py-3 text-ink-700">{inr(w.balancePaise)}</td>
              <td className="px-4 py-3"><Button variant="secondary" onClick={() => setSelected(w)}>Adjust</Button></td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(w.updatedAt)}</td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Adjust wallet · ${selected?.school?.name ?? ''}`} footer={<><Button variant="secondary" onClick={() => setSelected(null)}>Cancel</Button><Button form="wallet-form" type="submit" loading={busy}>Apply</Button></>}>
        <form id="wallet-form" onSubmit={adjust} className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <Field label="Amount (₹)" hint="Use a negative amount to debit the wallet.">
            <Input type="number" step="1" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Reason"><Textarea rows={3} required value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </form>
      </Modal>
    </div>
  );
}

