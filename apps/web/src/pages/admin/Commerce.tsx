import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, fmtDateTime, inr } from '../../lib/format';
import {
  Badge, Button, Card, DataState, ErrorNote, Field, Input, Modal, PageHeader, Pagination, Select, Table,
} from '../../components/ui';
import type { Meta } from '../../lib/types';

const ORDER_STATUSES = ['DRAFT', 'SENT', 'QUOTED', 'ACCEPTED', 'IN_PRODUCTION', 'DISPATCHED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'DISPUTED'];

export function AdminOrders() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<any>(null);
  const [newStatus, setNewStatus] = useState('');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-orders', page, status],
    queryFn: () => api.get<any[]>(`/admin/orders${buildQuery({ page, limit: 10, status })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  async function override() {
    setErr(null);
    try {
      await api.patch(`/admin/orders/${selected.id}/status`, { status: newStatus, reason });
      setSelected(null);
      setNewStatus('');
      setReason('');
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update');
    }
  }

  async function freeze(row: any, on: boolean) {
    await api.post(`/admin/orders/${row.id}/${on ? 'freeze' : 'release'}`);
    qc.invalidateQueries({ queryKey: ['admin-orders'] });
  }

  return (
    <div>
      <PageHeader title="Orders" subtitle="Every order across schools and vendors. Override, freeze or release when needed." />
      <Card className="mb-4 p-3">
        <Select className="max-w-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </Select>
      </Card>
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No orders yet">
        <Table head={['Order', 'School', 'Vendor', 'Total', 'Payment', 'Status', 'Frozen', 'Actions']}>
          {(data?.data ?? []).map((o: any) => (
            <tr key={o.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{o.orderNo}<br /><span className="text-xs text-slate-400">{fmtDate(o.createdAt)}</span></td>
              <td className="px-4 py-3 text-slate-600">{o.school?.name ?? '—'}</td>
              <td className="px-4 py-3 text-slate-600">{o.vendor?.businessName ?? '—'}</td>
              <td className="px-4 py-3 text-slate-600">{inr(o.totalPaise)}</td>
              <td className="px-4 py-3"><Badge status={o.paymentStatus} /></td>
              <td className="px-4 py-3"><Badge status={o.status} /></td>
              <td className="px-4 py-3">{o.frozen ? <Badge status="ON_HOLD">Yes</Badge> : '—'}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1.5">
                  <Button variant="secondary" onClick={() => { setSelected(o); setNewStatus(o.status); }}>Override</Button>
                  <Button variant={o.frozen ? 'secondary' : 'ghost'} onClick={() => freeze(o, !o.frozen)}>{o.frozen ? 'Release' : 'Freeze'}</Button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Override order status" footer={<><Button variant="secondary" onClick={() => setSelected(null)}>Cancel</Button><Button onClick={override} disabled={!reason}>Apply</Button></>}>
        <div className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <p className="text-sm text-slate-500">Order {selected?.orderNo}</p>
          <Field label="New status">
            <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </Select>
          </Field>
          <Field label="Reason (required, audited)"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </div>
      </Modal>
    </div>
  );
}

export function AdminCommission() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-rules'], queryFn: () => api.get<any[]>('/admin/commission-rules') });
  const summary = useQuery({ queryKey: ['admin-commission-summary'], queryFn: () => api.get<any>('/admin/commission/summary') });
  const vendors = useQuery({ queryKey: ['admin-vendors-all'], queryFn: () => api.get<any[]>('/admin/vendors?limit=100') });
  const [form, setForm] = useState({ scope: 'GLOBAL', category: '', vendorId: '', type: 'PERCENTAGE', ratePercent: '8', flatRupees: '', gstOnCommission: 'true' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.post('/admin/commission-rules', {
        scope: form.scope,
        category: form.scope === 'CATEGORY' ? form.category : undefined,
        vendorId: form.scope === 'VENDOR' ? form.vendorId : undefined,
        type: form.type,
        rateBps: form.type === 'PERCENTAGE' ? Math.round(Number(form.ratePercent) * 100) : 0,
        flatPaise: form.type === 'FLAT' ? Math.round(Number(form.flatRupees) * 100) : undefined,
        gstOnCommission: form.gstOnCommission === 'true',
      });
      qc.invalidateQueries({ queryKey: ['admin-rules'] });
      qc.invalidateQueries({ queryKey: ['admin-commission-summary'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create rule');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Commission & rules" subtitle="The admin sets commission; the most specific rule wins and is locked on each order." />
      <div className="grid gap-4 sm:grid-cols-3">
        {(summary.data?.data?.byAccount ?? []).map((a: any) => (
          <Card key={`${a.account}-${a.direction}`} className="p-4">
            <p className="text-xs uppercase text-slate-400">{a.account.replace(/_/g, ' ')} · {a.direction}</p>
            <p className="mt-1 text-xl font-semibold text-slate-800">{inr(a._sum?.amountPaise ?? 0)}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-5 p-5">
        <h3 className="font-semibold text-slate-900">Create commission rule</h3>
        <form onSubmit={create} className="mt-3 grid gap-3 md:grid-cols-3">
          {err && <div className="md:col-span-3"><ErrorNote>{err}</ErrorNote></div>}
          <Field label="Scope">
            <Select value={form.scope} onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value }))}>
              <option value="GLOBAL">Global</option>
              <option value="CATEGORY">Category</option>
              <option value="VENDOR">Vendor</option>
            </Select>
          </Field>
          {form.scope === 'CATEGORY' && (
            <Field label="Category"><Input required value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} placeholder="Books and stationery" /></Field>
          )}
          {form.scope === 'VENDOR' && (
            <Field label="Vendor">
              <Select required value={form.vendorId} onChange={(e) => setForm((f) => ({ ...f, vendorId: e.target.value }))}>
                <option value="">Select vendor</option>
                {(vendors.data?.data ?? []).map((v: any) => <option key={v.id} value={v.id}>{v.businessName}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Type">
            <Select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
              <option value="PERCENTAGE">Percentage</option>
              <option value="FLAT">Flat amount</option>
            </Select>
          </Field>
          {form.type === 'PERCENTAGE' ? (
            <Field label="Rate (%)"><Input type="number" step="0.01" value={form.ratePercent} onChange={(e) => setForm((f) => ({ ...f, ratePercent: e.target.value }))} /></Field>
          ) : (
            <Field label="Flat amount (₹)"><Input type="number" value={form.flatRupees} onChange={(e) => setForm((f) => ({ ...f, flatRupees: e.target.value }))} /></Field>
          )}
          <Field label="GST on commission">
            <Select value={form.gstOnCommission} onChange={(e) => setForm((f) => ({ ...f, gstOnCommission: e.target.value }))}>
              <option value="true">Yes (18%)</option>
              <option value="false">No</option>
            </Select>
          </Field>
          <div className="flex items-end"><Button type="submit" loading={busy}>Create rule</Button></div>
        </form>
      </Card>

      <div className="mt-5">
        <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No commission rules">
          <Table head={['Scope', 'Target', 'Type', 'Rate / amount', 'GST', 'Status']}>
            {(data?.data ?? []).map((r: any) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-4 py-3"><Badge>{r.scope}</Badge></td>
                <td className="px-4 py-3 text-slate-600">{r.category ?? r.vendorId ?? 'All'}</td>
                <td className="px-4 py-3 text-slate-600">{r.type}</td>
                <td className="px-4 py-3 font-medium text-slate-700">{r.type === 'FLAT' ? inr(r.flatPaise) : `${(r.rateBps / 100).toFixed(2)}%`}</td>
                <td className="px-4 py-3 text-slate-600">{r.gstOnCommission ? '18%' : '—'}</td>
                <td className="px-4 py-3"><Badge status={r.status} /></td>
              </tr>
            ))}
          </Table>
        </DataState>
      </div>
    </div>
  );
}

export function AdminSettlements() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-settlements'], queryFn: () => api.get<any[]>('/admin/settlements') });
  const vendors = useQuery({ queryKey: ['admin-vendors-all'], queryFn: () => api.get<any[]>('/admin/vendors?limit=100') });
  const [form, setForm] = useState({ vendorId: '', periodFrom: '', periodTo: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function generate(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.post('/admin/settlements', form);
      qc.invalidateQueries({ queryKey: ['admin-settlements'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not generate settlement');
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(row: any, status: string) {
    await api.patch(`/admin/settlements/${row.id}`, { status, payoutRef: status === 'PAID' ? `payout_${row.id}` : undefined });
    qc.invalidateQueries({ queryKey: ['admin-settlements'] });
  }

  return (
    <div>
      <PageHeader title="Settlements" subtitle="Approve vendor payouts. The net amount is gross minus commission and GST on commission." />
      <Card className="mb-4 p-5">
        <form onSubmit={generate} className="grid gap-3 md:grid-cols-4">
          {err && <div className="md:col-span-4"><ErrorNote>{err}</ErrorNote></div>}
          <Field label="Vendor">
            <Select required value={form.vendorId} onChange={(e) => setForm((f) => ({ ...f, vendorId: e.target.value }))}>
              <option value="">Select vendor</option>
              {(vendors.data?.data ?? []).map((v: any) => <option key={v.id} value={v.id}>{v.businessName}</option>)}
            </Select>
          </Field>
          <Field label="Period from"><Input type="date" required value={form.periodFrom} onChange={(e) => setForm((f) => ({ ...f, periodFrom: e.target.value }))} /></Field>
          <Field label="Period to"><Input type="date" required value={form.periodTo} onChange={(e) => setForm((f) => ({ ...f, periodTo: e.target.value }))} /></Field>
          <div className="flex items-end"><Button type="submit" loading={busy}>Generate</Button></div>
        </form>
      </Card>
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No settlements yet">
        <Table head={['Vendor', 'Period', 'Gross', 'Commission', 'GST', 'Net', 'Status', 'Actions']}>
          {(data?.data ?? []).map((s: any) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{s.vendor?.businessName ?? '—'}</td>
              <td className="px-4 py-3 text-slate-500">{fmtDate(s.periodFrom)} – {fmtDate(s.periodTo)}</td>
              <td className="px-4 py-3 text-slate-600">{inr(s.grossPaise)}</td>
              <td className="px-4 py-3 text-slate-600">{inr(s.commissionPaise)}</td>
              <td className="px-4 py-3 text-slate-600">{inr(s.gstOnCommissionPaise)}</td>
              <td className="px-4 py-3 font-semibold text-slate-800">{inr(s.netPayablePaise)}</td>
              <td className="px-4 py-3"><Badge status={s.status} /></td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1.5">
                  {s.status === 'PENDING' && <Button variant="secondary" onClick={() => setStatus(s, 'APPROVED')}>Approve</Button>}
                  {s.status === 'APPROVED' && <Button onClick={() => setStatus(s, 'PAID')}>Mark paid</Button>}
                  {s.status !== 'PAID' && <Button variant="ghost" onClick={() => setStatus(s, 'ON_HOLD')}>Hold</Button>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </DataState>
    </div>
  );
}

export function AdminTransactions() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-transactions', page],
    queryFn: () => api.get<any[]>(`/admin/transactions${buildQuery({ page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  return (
    <div>
      <PageHeader title="Transactions" subtitle="Captured payments with the commission split." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No captured payments yet">
        <Table head={['Payment', 'Amount', 'Commission', 'GST', 'Vendor payable', 'Captured at']}>
          {(data?.data ?? []).map((p: any) => (
            <tr key={p.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.id.slice(0, 8)}…</td>
              <td className="px-4 py-3 font-medium text-slate-800">{inr(p.amountPaise)}</td>
              <td className="px-4 py-3 text-slate-600">{inr(p.split?.commissionPaise)}</td>
              <td className="px-4 py-3 text-slate-600">{inr(p.split?.gstOnCommissionPaise)}</td>
              <td className="px-4 py-3 font-medium text-emerald-700">{inr(p.split?.vendorPayablePaise)}</td>
              <td className="px-4 py-3 text-slate-500">{fmtDateTime(p.paidAt)}</td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}
