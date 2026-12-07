import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, fmtDateTime, inr } from '../../lib/format';
import {
  Badge, Button, Card, DataState, ErrorNote, Field, Input, Modal, PageHeader, Pagination, Select, Table, Textarea,
} from '../../components/ui';
import type { Meta } from '../../lib/types';

export function VendorRequirements() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useQuery({
    queryKey: ['vendor-requirements', page],
    queryFn: () => api.get<any[]>(`/vendor/requirements${buildQuery({ page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  return (
    <div>
      <PageHeader title="RFQs" subtitle="Requirements schools have sent to you." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No RFQs received yet">
        <Table head={['Requirement', 'School', 'Items', 'Deadline', 'Status', '']}>
          {(data?.data ?? []).map((r: any) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{r.title}<br /><span className="text-xs text-slate-400">{r.academicYear ?? ''}</span></td>
              <td className="px-4 py-3 text-slate-600">{r.school?.name ?? '—'}</td>
              <td className="px-4 py-3 text-slate-600">{(r.items ?? []).length}</td>
              <td className="px-4 py-3 text-slate-500">{fmtDate(r.deadline)}</td>
              <td className="px-4 py-3"><Badge status={r.status} /></td>
              <td className="px-4 py-3"><Link to={`/vendor/requirements/${r.id}`} className="text-sm font-medium text-brand-700 hover:underline">Quote →</Link></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}

export function VendorRequirementDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-requirement', id], queryFn: () => api.get<any>(`/vendor/requirements/${id}`) });
  const req = data?.data;
  const activeQuote = (req?.quotations ?? []).find((q: any) => q.status === 'SUBMITTED');

  const [lines, setLines] = useState<Record<string, { price: string; qty: string }>>({});
  const [extra, setExtra] = useState({ tax: '', discount: '', deliveryDate: '', validTill: '', terms: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!req) return;
    const next: Record<string, { price: string; qty: string }> = {};
    for (const it of req.items ?? []) {
      const sizeQty = (it.sizes ?? []).reduce((s: number, x: any) => s + (x.qty ?? 0), 0);
      next[it.id] = { price: '', qty: String(it.studentCount ?? sizeQty ?? 1) };
    }
    setLines(next);
  }, [req]);

  function setLine(itemId: string, key: 'price' | 'qty', v: string) {
    setLines((l) => ({ ...l, [itemId]: { ...l[itemId], [key]: v } }));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const items = (req?.items ?? []).map((it: any) => ({
        requirementItemId: it.id,
        description: `${it.category} — ${it.description}`,
        unitPricePaise: Math.round(Number(lines[it.id]?.price ?? 0) * 100),
        qty: Number(lines[it.id]?.qty ?? 1),
      }));
      if (items.some((i: any) => !i.unitPricePaise)) {
        throw new Error('Enter unit prices for all items');
      }
      await api.post(`/vendor/requirements/${id}/quotations`, {
        items,
        taxPaise: Math.round(Number(extra.tax || 0) * 100),
        discountPaise: Math.round(Number(extra.discount || 0) * 100),
        deliveryDate: extra.deliveryDate ? new Date(extra.deliveryDate).toISOString() : undefined,
        validTill: extra.validTill ? new Date(extra.validTill).toISOString() : undefined,
        terms: extra.terms || undefined,
      });
      setMsg('Quotation submitted. The school will be notified.');
      qc.invalidateQueries({ queryKey: ['vendor-requirement', id] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit quotation');
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(quotationId: string) {
    await api.patch(`/vendor/quotations/${quotationId}`, { withdraw: true });
    qc.invalidateQueries({ queryKey: ['vendor-requirement', id] });
  }

  return (
    <div>
      <Link to="/vendor/requirements" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" /> Back</Link>
      <DataState loading={isLoading} error={error}>
        {req && (
          <>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold text-slate-900">{req.title}</h1>
                <p className="mt-1 text-sm text-slate-500">{req.school?.name} · Deadline {fmtDate(req.deadline)}</p>
              </div>
              <Badge status={req.status} />
            </div>
            {msg && <div className="mt-3 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{msg}</div>}

            <Card className="mt-5 p-5">
              <h3 className="font-semibold text-slate-900">Items requested</h3>
              <div className="mt-3 space-y-2">
                {(req.items ?? []).map((it: any) => (
                  <div key={it.id} className="rounded-lg border border-slate-200 p-3">
                    <p className="font-medium text-slate-700">{it.category} — {it.description}</p>
                    {it.studentCount ? <p className="text-xs text-slate-400">Students: {it.studentCount}</p> : null}
                    {(it.sizes ?? []).length > 0 && <div className="mt-2 flex flex-wrap gap-2">{it.sizes.map((s: any, i: number) => <Badge key={i}>{s.size}: {s.qty}</Badge>)}</div>}
                  </div>
                ))}
              </div>
            </Card>

            {activeQuote ? (
              <Card className="mt-5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-900">Your quotation</h3>
                  <Badge status={activeQuote.status} />
                </div>
                <Table head={['Description', 'Qty', 'Unit', 'Total']}>
                  {(activeQuote.items ?? []).map((qi: any) => (
                    <tr key={qi.id}>
                      <td className="px-4 py-3 text-slate-700">{qi.description}</td>
                      <td className="px-4 py-3 text-slate-600">{qi.qty}</td>
                      <td className="px-4 py-3 text-slate-600">{inr(qi.unitPricePaise)}</td>
                      <td className="px-4 py-3 font-medium text-slate-700">{inr(qi.totalPaise)}</td>
                    </tr>
                  ))}
                </Table>
                <div className="mt-3 text-right text-sm text-slate-600">
                  <p>Subtotal {inr(activeQuote.subtotalPaise)} · Tax {inr(activeQuote.taxPaise)} · Discount {inr(activeQuote.discountPaise)}</p>
                  <p className="text-lg font-semibold text-slate-900">{inr(activeQuote.grandTotalPaise)}</p>
                </div>
                <Button variant="secondary" className="mt-3" onClick={() => withdraw(activeQuote.id)}>Withdraw quotation</Button>
              </Card>
            ) : (
              <Card className="mt-5 p-5">
                <h3 className="font-semibold text-slate-900">Submit quotation</h3>
                <form onSubmit={submit} className="mt-3 space-y-3">
                  {err && <ErrorNote>{err}</ErrorNote>}
                  <div className="space-y-2">
                    {(req.items ?? []).map((it: any) => (
                      <div key={it.id} className="grid items-end gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_120px_120px]">
                        <p className="text-sm text-slate-600">{it.category} — {it.description}</p>
                        <Field label="Qty"><Input type="number" min={1} value={lines[it.id]?.qty ?? ''} onChange={(e) => setLine(it.id, 'qty', e.target.value)} /></Field>
                        <Field label="Unit price (₹)"><Input type="number" min={0} required value={lines[it.id]?.price ?? ''} onChange={(e) => setLine(it.id, 'price', e.target.value)} /></Field>
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <Field label="Tax (₹)"><Input type="number" value={extra.tax} onChange={(e) => setExtra((x) => ({ ...x, tax: e.target.value }))} /></Field>
                    <Field label="Discount (₹)"><Input type="number" value={extra.discount} onChange={(e) => setExtra((x) => ({ ...x, discount: e.target.value }))} /></Field>
                    <Field label="Delivery date"><Input type="date" value={extra.deliveryDate} onChange={(e) => setExtra((x) => ({ ...x, deliveryDate: e.target.value }))} /></Field>
                    <Field label="Valid till"><Input type="date" value={extra.validTill} onChange={(e) => setExtra((x) => ({ ...x, validTill: e.target.value }))} /></Field>
                  </div>
                  <Field label="Terms"><Textarea rows={2} value={extra.terms} onChange={(e) => setExtra((x) => ({ ...x, terms: e.target.value }))} /></Field>
                  <Button type="submit" loading={busy}>Submit quotation</Button>
                </form>
              </Card>
            )}
          </>
        )}
      </DataState>
    </div>
  );
}

export function VendorQuotations() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-quotations'], queryFn: () => api.get<any[]>('/vendor/quotations') });
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ tax: '', discount: '', terms: '' });
  const [err, setErr] = useState<string | null>(null);

  function openEdit(q: any) {
    setEditing(q);
    setForm({ tax: String(Number(q.taxPaise) / 100), discount: String(Number(q.discountPaise) / 100), terms: q.terms ?? '' });
  }

  async function save() {
    setErr(null);
    try {
      await api.patch(`/vendor/quotations/${editing.id}`, {
        taxPaise: Math.round(Number(form.tax || 0) * 100),
        discountPaise: Math.round(Number(form.discount || 0) * 100),
        terms: form.terms || undefined,
      });
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['vendor-quotations'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not revise quotation');
    }
  }

  async function withdraw(id: string) {
    await api.patch(`/vendor/quotations/${id}`, { withdraw: true });
    qc.invalidateQueries({ queryKey: ['vendor-quotations'] });
  }

  return (
    <div>
      <PageHeader title="Quotations" subtitle="All quotations you have submitted." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No quotations yet">
        <Table head={['Requirement', 'Total', 'Delivery', 'Status', 'Submitted', '']}>
          {(data?.data ?? []).map((q: any) => (
            <tr key={q.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{q.requirement?.title ?? '—'}</td>
              <td className="px-4 py-3 text-slate-600">{inr(q.grandTotalPaise)}</td>
              <td className="px-4 py-3 text-slate-500">{fmtDate(q.deliveryDate)}</td>
              <td className="px-4 py-3"><Badge status={q.status} /></td>
              <td className="px-4 py-3 text-slate-500">{fmtDateTime(q.createdAt)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  {q.status === 'SUBMITTED' && <Button variant="ghost" onClick={() => openEdit(q)}>Revise</Button>}
                  {q.status === 'SUBMITTED' && <Button variant="ghost" onClick={() => withdraw(q.id)}>Withdraw</Button>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </DataState>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Revise quotation" footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save</Button></>}>
        <div className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tax (₹)"><Input type="number" value={form.tax} onChange={(e) => setForm((f) => ({ ...f, tax: e.target.value }))} /></Field>
            <Field label="Discount (₹)"><Input type="number" value={form.discount} onChange={(e) => setForm((f) => ({ ...f, discount: e.target.value }))} /></Field>
          </div>
          <Field label="Terms"><Textarea rows={3} value={form.terms} onChange={(e) => setForm((f) => ({ ...f, terms: e.target.value }))} /></Field>
        </div>
      </Modal>
    </div>
  );
}
