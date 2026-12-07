import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileText } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, fmtDateTime, humanize, inr } from '../../lib/format';
import { Badge, Button, Card, DataState, ErrorNote, PageHeader, Pagination, StatCard, Table } from '../../components/ui';
import type { Meta } from '../../lib/types';

export function VendorOrders() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useQuery({
    queryKey: ['vendor-orders', page],
    queryFn: () => api.get<any[]>(`/vendor/orders${buildQuery({ page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  return (
    <div>
      <PageHeader title="Orders" subtitle="Orders awarded to you by schools." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No orders yet">
        <Table head={['Order', 'School', 'Total', 'Payment', 'Status', 'Created', '']}>
          {(data?.data ?? []).map((o: any) => (
            <tr key={o.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{o.orderNo}</td>
              <td className="px-4 py-3 text-slate-600">{o.school?.name ?? '—'}</td>
              <td className="px-4 py-3 text-slate-600">{inr(o.totalPaise)}</td>
              <td className="px-4 py-3"><Badge status={o.paymentStatus} /></td>
              <td className="px-4 py-3"><Badge status={o.status} /></td>
              <td className="px-4 py-3 text-slate-500">{fmtDate(o.createdAt)}</td>
              <td className="px-4 py-3"><Link to={`/vendor/orders/${o.id}`} className="text-sm font-medium text-brand-700 hover:underline">Open →</Link></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}

export function VendorOrderDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-order', id], queryFn: () => api.get<any>(`/vendor/orders/${id}`) });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const order = data?.data;
  const hasInvoice = (order?.invoices ?? []).length > 0;

  async function setStatus(status: string) {
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      await api.patch(`/vendor/orders/${id}/status`, { status });
      setMsg(`Order marked ${humanize(status)}.`);
      qc.invalidateQueries({ queryKey: ['vendor-order', id] });
      qc.invalidateQueries({ queryKey: ['vendor-orders'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update status');
    } finally {
      setBusy(false);
    }
  }

  async function generateInvoice() {
    setErr(null);
    setBusy(true);
    try {
      await api.post(`/vendor/orders/${id}/invoice`);
      setMsg('Invoice generated and sent to the school.');
      qc.invalidateQueries({ queryKey: ['vendor-order', id] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not generate invoice');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Link to="/vendor/orders" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" /> Back to orders</Link>
      <DataState loading={isLoading} error={error}>
        {order && (
          <>
            <div className="mt-4 flex flex-wrap justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold text-slate-900">{order.orderNo}</h1>
                <p className="text-sm text-slate-500">{order.school?.name} · {fmtDate(order.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2"><Badge status={order.paymentStatus} /><Badge status={order.status} /></div>
            </div>
            {msg && <div className="mt-3 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{msg}</div>}
            {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}

            <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
              <div className="space-y-5">
                <Card className="p-5">
                  <h3 className="font-semibold text-slate-900">Items</h3>
                  <div className="mt-3">
                    <Table head={['Item', 'Qty', 'Unit', 'Total']}>
                      {(order.items ?? []).map((it: any) => (
                        <tr key={it.id}>
                          <td className="px-4 py-3 text-slate-700">{it.description}</td>
                          <td className="px-4 py-3 text-slate-600">{it.qty}</td>
                          <td className="px-4 py-3 text-slate-600">{inr(it.unitPricePaise)}</td>
                          <td className="px-4 py-3 font-medium text-slate-700">{inr(it.totalPaise)}</td>
                        </tr>
                      ))}
                    </Table>
                    <p className="mt-3 text-right text-lg font-semibold text-slate-900">Total: {inr(order.totalPaise)}</p>
                  </div>
                </Card>
                <Card className="p-5">
                  <h3 className="font-semibold text-slate-900">Timeline</h3>
                  <ol className="mt-3 space-y-3">
                    {(order.history ?? []).map((h: any) => (
                      <li key={h.id} className="flex gap-3">
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                        <div>
                          <p className="text-sm text-slate-700">{humanize(h.toStatus)}</p>
                          <p className="text-xs text-slate-400">{fmtDateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Card>
              </div>

              <aside className="space-y-4">
                <Card className="p-5">
                  <h3 className="font-semibold text-slate-900">Fulfilment</h3>
                  {order.frozen && <p className="mt-2 text-sm text-rose-600">This order is frozen by the platform.</p>}
                  <div className="mt-3 flex flex-col gap-2">
                    {['CONFIRMED', 'ACCEPTED', 'PENDING'].includes(order.status) && <Button onClick={() => setStatus('IN_PRODUCTION')} loading={busy}>Mark in production</Button>}
                    {order.status === 'IN_PRODUCTION' && <Button onClick={() => setStatus('DISPATCHED')} loading={busy}>Mark dispatched</Button>}
                    {!['DISPATCHED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUNDED'].includes(order.status) && (
                      <p className="text-xs text-slate-400">School confirms delivery after dispatch.</p>
                    )}
                  </div>
                </Card>
                <Card className="p-5">
                  <h3 className="font-semibold text-slate-900">Invoice</h3>
                  {hasInvoice ? (
                    <div className="mt-2 space-y-2">
                      {order.invoices.map((inv: any) => (
                        <div key={inv.id} className="rounded-lg border border-slate-200 p-3">
                          <div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-700">{inv.invoiceNo}</span><Badge status={inv.status} /></div>
                          <p className="mt-1 text-sm text-slate-500">{inr(inv.totalPaise)} · due {fmtDate(inv.dueDate)}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Button className="mt-3 w-full" onClick={generateInvoice} loading={busy}><FileText className="h-4 w-4" /> Generate invoice</Button>
                  )}
                </Card>
              </aside>
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}

export function VendorEarnings() {
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-earnings'], queryFn: () => api.get<any>('/vendor/earnings') });
  const totals = data?.data?.totals ?? { gross: 0, commission: 0, gst: 0, payable: 0 };

  return (
    <div>
      <PageHeader title="Earnings" subtitle="Gross collections, platform commission, GST and your payable." />
      <DataState loading={isLoading} error={error}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Gross" value={inr(Number(totals.gross))} />
          <StatCard label="Commission" value={inr(Number(totals.commission))} />
          <StatCard label="GST on commission" value={inr(Number(totals.gst))} />
          <StatCard label="Payable to you" value={inr(Number(totals.payable))} />
        </div>
        <Card className="mt-6 p-5">
          <h3 className="font-semibold text-slate-900">Per-order breakdown</h3>
          <div className="mt-3">
            <DataState isEmpty={(data?.data?.orders ?? []).length === 0} emptyText="No earnings yet">
              <Table head={['Order', 'Status', 'Gross', 'Commission', 'GST', 'Payable']}>
                {(data?.data?.orders ?? []).map((o: any) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-700">{o.orderNo}</td>
                    <td className="px-4 py-3"><Badge status={o.status} /></td>
                    <td className="px-4 py-3 text-slate-600">{inr(Number(o.split?.gross ?? 0))}</td>
                    <td className="px-4 py-3 text-slate-600">{inr(Number(o.split?.commission ?? 0))}</td>
                    <td className="px-4 py-3 text-slate-600">{inr(Number(o.split?.gst ?? 0))}</td>
                    <td className="px-4 py-3 font-medium text-emerald-700">{inr(Number(o.split?.payable ?? 0))}</td>
                  </tr>
                ))}
              </Table>
            </DataState>
          </div>
        </Card>
      </DataState>
    </div>
  );
}

export function VendorSettlements() {
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-settlements'], queryFn: () => api.get<any[]>('/vendor/settlements') });

  return (
    <div>
      <PageHeader title="Settlements" subtitle="Payout batches released by the platform." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No settlements yet">
        <Table head={['Period', 'Orders', 'Amount', 'Status', 'Created']}>
          {(data?.data ?? []).map((s: any) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{fmtDate(s.periodStart)} – {fmtDate(s.periodEnd)}</td>
              <td className="px-4 py-3 text-slate-600">{s.orders?.length ?? 0}</td>
              <td className="px-4 py-3 text-slate-600">{inr(s.amountPaise)}</td>
              <td className="px-4 py-3"><Badge status={s.status} /></td>
              <td className="px-4 py-3 text-slate-500">{fmtDate(s.createdAt)}</td>
            </tr>
          ))}
        </Table>
      </DataState>
    </div>
  );
}
