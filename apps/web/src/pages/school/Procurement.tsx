import { FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Send } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, fmtDateTime, humanize, inr } from '../../lib/format';
import {
  Alert, Badge, Button, Card, DataState, ErrorNote, Field, Input, Modal, PageHeader, Pagination, PrintButton, Select, Table, Textarea,
} from '../../components/ui';
import { BulkImport } from '../../components/BulkImport';
import type { Meta } from '../../lib/types';

export function SchoolVendors() {
  const qc = useQueryClient();
  const linked = useQuery({ queryKey: ['school-vendors'], queryFn: () => api.get<any[]>('/school/vendors') });
  const directory = useQuery({ queryKey: ['school-vendor-directory'], queryFn: () => api.get<any[]>('/school/directory/vendors') });
  const [busy, setBusy] = useState<string | null>(null);
  const [catalogVendor, setCatalogVendor] = useState<string | null>(null);
  const catalog = useQuery({
    queryKey: ['school-vendor-catalog', catalogVendor],
    queryFn: () => api.get<any[]>(`/school/vendors/${catalogVendor}/catalog`),
    enabled: Boolean(catalogVendor),
  });
  const catalogVendorName = (linked.data?.data ?? []).find((l: any) => l.vendorId === catalogVendor)?.vendor?.businessName;

  async function request(vendorId: string) {
    setBusy(vendorId);
    try {
      await api.post('/school/vendors/request', { vendorId });
      qc.invalidateQueries({ queryKey: ['school-vendors'] });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageHeader title="Vendors" subtitle="Vendors linked to your school, plus the approved vendor directory." />
      <DataState loading={linked.isLoading} error={linked.error} isEmpty={!linked.isLoading && (linked.data?.data ?? []).length === 0} emptyText="No vendors linked yet">
        <Table head={['Vendor', 'Categories', 'Status', 'Linked on', '']}>
          {(linked.data?.data ?? []).map((l: any) => (
            <tr key={l.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{l.vendor?.businessName}</td>
              <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{(l.vendor?.categories ?? []).map((c: string) => <Badge key={c}>{c}</Badge>)}</div></td>
              <td className="px-4 py-3"><Badge status={l.status} /></td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(l.createdAt)}</td>
              <td className="px-4 py-3">
                {l.status === 'ACTIVE' && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" onClick={() => setCatalogVendor(l.vendorId)}>Catalog</Button>
                    <Link to={`/school/requirements`} className="text-sm text-brand-700 hover:underline">Buy from vendor →</Link>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </DataState>

      <h3 className="mt-8 font-semibold text-ink-900">Vendor directory</h3>
      <p className="text-sm text-ink-500">Request a link with another approved vendor.</p>
      <div className="mt-3">
        <DataState loading={directory.isLoading} error={directory.error} isEmpty={!directory.isLoading && (directory.data?.data ?? []).length === 0} emptyText="No vendors available">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(directory.data?.data ?? []).map((v: any) => {
              const isLinked = (linked.data?.data ?? []).some((l: any) => l.vendorId === v.id && l.status === 'ACTIVE');
              return (
                <Card key={v.id} className="p-4">
                  <p className="font-medium text-ink-800">{v.businessName}</p>
                  <div className="mt-1 flex flex-wrap gap-1">{(v.categories ?? []).slice(0, 3).map((c: string) => <Badge key={c}>{c}</Badge>)}</div>
                  <div className="mt-3">
                    {isLinked ? <Badge status="ACTIVE">Linked</Badge> : <Button variant="secondary" onClick={() => request(v.id)} loading={busy === v.id}><Plus className="h-4 w-4" /> Request link</Button>}
                  </div>
                </Card>
              );
            })}
          </div>
        </DataState>
      </div>

      <Modal open={Boolean(catalogVendor)} onClose={() => setCatalogVendor(null)} title={`${catalogVendorName ?? 'Vendor'} catalog`} wide>
        <DataState loading={catalog.isLoading} error={catalog.error} isEmpty={!catalog.isLoading && (catalog.data?.data ?? []).length === 0} emptyText="This vendor has no active catalog items">
          <div className="grid gap-3 sm:grid-cols-2">
            {(catalog.data?.data ?? []).map((it: any) => (
              <Card key={it.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-ink-400">{it.category}</p>
                    <p className="font-medium text-ink-800">{it.name}</p>
                  </div>
                  <Badge status={it.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>
                {it.description && <p className="mt-2 text-sm text-ink-500">{it.description}</p>}
                <div className="mt-2 flex flex-wrap gap-1">
                  {(it.sizes ?? []).map((s: any) => <Badge key={s.id}>{s.label} · {inr(s.pricePaise)}</Badge>)}
                </div>
              </Card>
            ))}
          </div>
        </DataState>
      </Modal>
    </div>
  );
}

export function SchoolRequirements() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', academicYear: '', deadline: '', category: '', description: '', studentCount: '', sizes: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['school-requirements', page],
    queryFn: () => api.get<any[]>(`/school/requirements${buildQuery({ page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const sizes = form.sizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const [size, qty] = s.split(':');
          return { size: (size ?? '').trim(), qty: Number(qty) || 0 };
        });
      const res = await api.post<any>('/school/requirements', {
        title: form.title,
        academicYear: form.academicYear || undefined,
        deadline: form.deadline ? new Date(form.deadline).toISOString() : undefined,
        items: [{ category: form.category, description: form.description, studentCount: form.studentCount ? Number(form.studentCount) : undefined, sizes }],
      });
      setOpen(false);
      setForm({ title: '', academicYear: '', deadline: '', category: '', description: '', studentCount: '', sizes: '' });
      qc.invalidateQueries({ queryKey: ['school-requirements'] });
      navigate(`/school/requirements/${res.data.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create requirement');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Requirements (RFQ)"
        subtitle="Raise requirements and send them to linked vendors for quotations."
        actions={
          <>
            <BulkImport
              templateName="requirements-template.csv"
              headers={['title', 'academicYear', 'deadline', 'category', 'description', 'studentCount', 'sizes']}
              sample={[{ title: 'Uniforms for 2026-27', academicYear: '2026-27', deadline: '2026-03-31', category: 'Uniforms', description: 'Class-wise uniform sets for the new academic year', studentCount: '1200', sizes: 'S:120|M:260|L:300|XL:180' }]}
              description="Import requirements from a CSV. Each row creates one requirement with one item. Use | between size variants and size:qty for quantities."
              onImport={async (rows) => {
                const failed: Array<{ row: number; message: string }> = [];
                let success = 0;
                for (const [index, row] of rows.entries()) {
                  try {
                    const sizes = (row.sizes || '')
                      .split('|')
                      .map((value) => value.trim())
                      .filter(Boolean)
                      .map((value) => {
                        const [size, qty] = value.split(':');
                        return { size: (size ?? '').trim(), qty: Number(qty) || 0 };
                      });
                    await api.post('/school/requirements', {
                      title: row.title,
                      academicYear: row.academicYear || undefined,
                      deadline: row.deadline ? new Date(row.deadline).toISOString() : undefined,
                      items: [{
                        category: row.category,
                        description: row.description,
                        studentCount: row.studentCount ? Number(row.studentCount) : undefined,
                        sizes,
                      }],
                    });
                    success += 1;
                  } catch (e) {
                    failed.push({ row: index + 2, message: e instanceof Error ? e.message : 'Could not create requirement' });
                  }
                }
                qc.invalidateQueries({ queryKey: ['school-requirements'] });
                return { success, failed };
              }}
            />
            <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New requirement</Button>
          </>
        }
      />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No requirements yet">
        <Table head={['Title', 'Items', 'Deadline', 'Status', 'Created', '']}>
          {(data?.data ?? []).map((r: any) => (
            <tr key={r.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{r.title}<br /><span className="text-xs text-ink-400">{r.academicYear ?? ''}</span></td>
              <td className="px-4 py-3 text-ink-600">{r.items?.length ?? 0}</td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(r.deadline)}</td>
              <td className="px-4 py-3"><Badge status={r.status} /></td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(r.createdAt)}</td>
              <td className="px-4 py-3"><Link to={`/school/requirements/${r.id}`} className="text-sm font-medium text-brand-700 hover:underline">Open →</Link></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>

      <Modal open={open} onClose={() => setOpen(false)} title="New requirement" wide footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button form="req-form" type="submit" loading={busy}>Create</Button></>}>
        <form id="req-form" onSubmit={create} className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title"><Input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Uniforms for 2026-27" /></Field>
            <Field label="Academic year"><Input value={form.academicYear} onChange={(e) => setForm((f) => ({ ...f, academicYear: e.target.value }))} placeholder="2026-27" /></Field>
            <Field label="Category"><Input required value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} placeholder="Uniforms" /></Field>
            <Field label="Deadline"><Input type="date" value={form.deadline} onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))} /></Field>
            <Field label="Student count"><Input type="number" value={form.studentCount} onChange={(e) => setForm((f) => ({ ...f, studentCount: e.target.value }))} /></Field>
            <Field label="Sizes (label:qty, comma separated)" hint="Example: S:50, M:80, L:60"><Input value={form.sizes} onChange={(e) => setForm((f) => ({ ...f, sizes: e.target.value }))} placeholder="S:50, M:80, L:60" /></Field>
          </div>
          <Field label="Description"><Textarea rows={3} required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
        </form>
      </Modal>
    </div>
  );
}

export function SchoolRequirementDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading, error } = useQuery({ queryKey: ['school-requirement', id], queryFn: () => api.get<any>(`/school/requirements/${id}`) });
  const vendors = useQuery({ queryKey: ['school-vendors'], queryFn: () => api.get<any[]>('/school/vendors') });
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const req = data?.data;

  const activeVendors = (vendors.data?.data ?? []).filter((l: any) => l.status === 'ACTIVE');

  function toggle(vendorId: string) {
    setSelected((s) => (s.includes(vendorId) ? s.filter((x) => x !== vendorId) : [...s, vendorId]));
  }

  async function send() {
    setErr(null);
    if (selected.length === 0) {
      setErr('Select at least one linked vendor.');
      return;
    }
    setBusy(true);
    try {
      await api.post(`/school/requirements/${id}/send`, { vendorIds: selected });
      setSelected([]);
      qc.invalidateQueries({ queryKey: ['school-requirement', id] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not send requirement');
    } finally {
      setBusy(false);
    }
  }

  async function accept(quotationId: string) {
    setErr(null);
    try {
      const res = await api.post<any>(`/school/quotations/${quotationId}/accept`);
      qc.invalidateQueries({ queryKey: ['school-requirement', id] });
      navigate(`/school/orders/${res.data.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not accept quotation');
    }
  }

  return (
    <div>
      <Link to="/school/requirements" className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" /> Back</Link>
      <DataState loading={isLoading} error={error}>
        {req && (
          <>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900">{req.title}</h1>
                <p className="mt-1 text-sm text-ink-500">{req.academicYear ?? ''} · Deadline {fmtDate(req.deadline)}</p>
              </div>
              <Badge status={req.status} />
            </div>

            <Card className="mt-5 p-5">
              <h3 className="font-semibold text-ink-900">Items</h3>
              <div className="mt-3 space-y-2">
                {(req.items ?? []).map((it: any) => (
                  <div key={it.id} className="rounded-lg border border-ink-200 p-3">
                    <p className="font-medium text-ink-700">{it.category} — {it.description}</p>
                    {it.studentCount ? <p className="text-xs text-ink-400">Students: {it.studentCount}</p> : null}
                    {(it.sizes ?? []).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {it.sizes.map((s: any, i: number) => <Badge key={i}>{s.size}: {s.qty}</Badge>)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            <Card className="mt-5 p-5">
              <h3 className="font-semibold text-ink-900">Send to vendors</h3>
              <p className="text-sm text-ink-500">Select linked vendors to request quotations.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {activeVendors.length === 0 && <p className="text-sm text-ink-400">No active linked vendors. Ask the admin to link one.</p>}
                {activeVendors.map((l: any) => (
                  <button key={l.vendorId} onClick={() => toggle(l.vendorId)} className={`rounded-lg border px-3 py-1.5 text-sm ${selected.includes(l.vendorId) ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-ink-300 text-ink-600'}`}>
                    {l.vendor?.businessName}
                  </button>
                ))}
              </div>
              {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}
              <Button className="mt-3" onClick={send} loading={busy}><Send className="h-4 w-4" /> Send requirement</Button>
            </Card>

            <Card className="mt-5 p-5">
              <h3 className="font-semibold text-ink-900">Quotations</h3>
              {(req.quotations ?? []).length === 0 ? (
                <p className="mt-2 text-sm text-ink-400">No quotations yet.</p>
              ) : (
                <div className="mt-3 space-y-3">
                  {req.quotations.map((q: any) => {
                    const vendor = activeVendors.find((v: any) => v.vendorId === q.vendorId)?.vendor;
                    return (
                      <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 p-4">
                        <div>
                          <p className="font-medium text-ink-800">{vendor?.businessName ?? 'Vendor'}</p>
                          <p className="text-xs text-ink-400">Quote #{q.id.slice(0, 8)} · Delivery {fmtDate(q.deliveryDate)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-semibold text-ink-900">{inr(q.grandTotalPaise)}</p>
                          <Badge status={q.status} />
                        </div>
                        <div className="flex gap-2">
                          {q.status === 'SUBMITTED' && <Button onClick={() => accept(q.id)}>Accept & order</Button>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </>
        )}
      </DataState>
    </div>
  );
}

export function SchoolOrders() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useQuery({
    queryKey: ['school-orders', page],
    queryFn: () => api.get<any[]>(`/school/orders${buildQuery({ page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  return (
    <div>
      <PageHeader title="Orders" subtitle="Track orders from production to delivery and payment." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No orders yet">
        <Table head={['Order', 'Vendor', 'Total', 'Payment', 'Status', 'Created', '']}>
          {(data?.data ?? []).map((o: any) => (
            <tr key={o.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{o.orderNo}</td>
              <td className="px-4 py-3 text-ink-600">{o.vendor?.businessName ?? '—'}</td>
              <td className="px-4 py-3 text-ink-600">{inr(o.totalPaise)}</td>
              <td className="px-4 py-3"><Badge status={o.paymentStatus} /></td>
              <td className="px-4 py-3"><Badge status={o.status} /></td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(o.createdAt)}</td>
              <td className="px-4 py-3"><Link to={`/school/orders/${o.id}`} className="text-sm font-medium text-brand-700 hover:underline">Open →</Link></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}

export function SchoolOrderDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['school-order', id], queryFn: () => api.get<any>(`/school/orders/${id}`) });
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const order = data?.data;

  async function confirmDelivery() {
    setErr(null);
    try {
      await api.post(`/school/orders/${id}/confirm-delivery`);
      qc.invalidateQueries({ queryKey: ['school-order', id] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not confirm delivery');
    }
  }

  async function payInvoice(invoiceId: string) {
    setErr(null);
    try {
      await api.post(`/school/invoices/${invoiceId}/pay`);
      setMsg('Payment captured successfully. The ledger split is recorded.');
      qc.invalidateQueries({ queryKey: ['school-order', id] });
      qc.invalidateQueries({ queryKey: ['school-invoices'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Payment failed');
    }
  }

  async function submitReview(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await api.post(`/school/orders/${id}/review`, { rating: Number(rating), comment });
      setMsg('Thanks for your review.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit review');
    }
  }

  return (
    <div>
      <Link to="/school/orders" className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" /> Back to orders</Link>
      <DataState loading={isLoading} error={error}>
        {order && (
          <>
            <div className="mt-4 flex flex-wrap justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900">{order.orderNo}</h1>
                <p className="text-sm text-ink-500">{order.vendor?.businessName} · {fmtDate(order.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2"><Badge status={order.paymentStatus} /><Badge status={order.status} /><PrintButton /></div>
            </div>
            {msg && <div className="mt-3"><Alert tone="success">{msg}</Alert></div>}
            {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}

            <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
              <div className="space-y-5">
                <Card className="p-5">
                  <h3 className="font-semibold text-ink-900">Items</h3>
                  <div className="mt-3">
                    <Table head={['Item', 'Qty', 'Unit price', 'Total']}>
                      {(order.items ?? []).map((it: any) => (
                        <tr key={it.id}>
                          <td className="px-4 py-3 text-ink-700">{it.description}</td>
                          <td className="px-4 py-3 text-ink-600">{it.qty}</td>
                          <td className="px-4 py-3 text-ink-600">{inr(it.unitPricePaise)}</td>
                          <td className="px-4 py-3 font-medium text-ink-700">{inr(it.totalPaise)}</td>
                        </tr>
                      ))}
                    </Table>
                    <div className="mt-3 space-y-1 text-right text-sm">
                      <p className="text-ink-500">Subtotal: <span className="font-medium text-ink-700">{inr(order.subtotalPaise)}</span></p>
                      <p className="text-ink-500">Tax: <span className="font-medium text-ink-700">{inr(order.taxPaise)}</span></p>
                      <p className="text-lg font-semibold text-ink-900">Total: {inr(order.totalPaise)}</p>
                    </div>
                  </div>
                </Card>

                <Card className="p-5">
                  <h3 className="font-semibold text-ink-900">Timeline</h3>
                  <ol className="mt-3 space-y-3">
                    {(order.history ?? []).map((h: any) => (
                      <li key={h.id} className="flex gap-3">
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                        <div>
                          <p className="text-sm text-ink-700">{humanize(h.toStatus)}</p>
                          <p className="text-xs text-ink-400">{fmtDateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Card>

                {['DELIVERED', 'COMPLETED'].includes(order.status) && (
                  <Card className="p-5">
                    <h3 className="font-semibold text-ink-900">Rate this vendor</h3>
                    <form onSubmit={submitReview} className="mt-3 flex flex-wrap items-end gap-3">
                      <Field label="Rating">
                        <Select value={rating} onChange={(e) => setRating(e.target.value)}>
                          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
                        </Select>
                      </Field>
                      <div className="min-w-[200px] flex-1"><Field label="Comment"><Input value={comment} onChange={(e) => setComment(e.target.value)} /></Field></div>
                      <Button type="submit">Submit review</Button>
                    </form>
                  </Card>
                )}
              </div>

              <aside className="space-y-4">
                <Card className="p-5">
                  <h3 className="font-semibold text-ink-900">Delivery</h3>
                  <p className="mt-2 text-sm text-ink-500">Expected: {fmtDate(order.expectedDelivery)}</p>
                  <p className="text-sm text-ink-500">Delivered: {fmtDate(order.deliveredAt)}</p>
                  {order.status === 'DISPATCHED' && (
                    <Button className="mt-3 w-full" onClick={confirmDelivery}>Confirm delivery</Button>
                  )}
                </Card>
                <Card className="p-5">
                  <h3 className="font-semibold text-ink-900">Invoices</h3>
                  {(order.invoices ?? []).length === 0 && <p className="mt-2 text-sm text-ink-400">No invoice yet.</p>}
                  <div className="mt-2 space-y-2">
                    {(order.invoices ?? []).map((inv: any) => (
                      <div key={inv.id} className="rounded-lg border border-ink-200 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-ink-700">{inv.invoiceNo}</span>
                          <Badge status={inv.status} />
                        </div>
                        <p className="mt-1 text-sm text-ink-500">{inr(inv.totalPaise)} · due {fmtDate(inv.dueDate)}</p>
                        {inv.status !== 'PAID' && <Button className="mt-2 w-full" onClick={() => payInvoice(inv.id)}>Pay now</Button>}
                      </div>
                    ))}
                  </div>
                </Card>
              </aside>
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}

export function SchoolInvoices() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['school-invoices'], queryFn: () => api.get<any[]>('/school/invoices') });
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function pay(invoiceId: string) {
    setErr(null);
    setMsg(null);
    try {
      await api.post(`/school/invoices/${invoiceId}/pay`);
      setMsg('Payment captured. Commission and vendor payable recorded.');
      qc.invalidateQueries({ queryKey: ['school-invoices'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Payment failed');
    }
  }

  return (
    <div>
      <PageHeader title="Invoices" subtitle="Pay invoices online. Commission is deducted automatically." />
      {msg && <div className="mb-3"><Alert tone="success">{msg}</Alert></div>}
      {err && <div className="mb-3"><ErrorNote>{err}</ErrorNote></div>}
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No invoices yet">
        <Table head={['Invoice', 'Total', 'Due', 'Status', 'Created', '']}>
          {(data?.data ?? []).map((inv: any) => (
            <tr key={inv.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{inv.invoiceNo}</td>
              <td className="px-4 py-3 text-ink-600">{inr(inv.totalPaise)}</td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(inv.dueDate)}</td>
              <td className="px-4 py-3"><Badge status={inv.status} /></td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(inv.createdAt)}</td>
              <td className="px-4 py-3">{inv.status !== 'PAID' && <Button onClick={() => pay(inv.id)}>Pay now</Button>}</td>
            </tr>
          ))}
        </Table>
      </DataState>
    </div>
  );
}
