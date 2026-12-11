import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ClipboardList, FileText, Package, Receipt, ShoppingCart, Store, Wallet } from 'lucide-react';
import { api } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { Badge, Card, DataState, PageHeader, StatCard, Table } from '../../components/ui';

export default function VendorDashboard() {
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-dashboard'], queryFn: () => api.get<any>('/vendor/dashboard') });
  const k = data?.data?.kpis ?? {};
  const recentOrders = data?.data?.recentOrders ?? [];

  return (
    <div>
      <PageHeader title="Your vendor workspace" eyebrow="Vendor panel" subtitle="Win the right requirements, fulfil orders, and keep payouts predictable." />

      <DataState loading={isLoading} error={error}>
        <div className="relative overflow-hidden rounded-[24px] bg-ink-900 p-6 text-white shadow-lift sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-bridge-grid opacity-50" />
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-marigold-300">Growth engine</p>
              <h2 className="mt-2 max-w-xl font-display text-3xl font-semibold leading-tight">Be ready for the next school requirement.</h2>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to="/vendor/requirements" className="inline-flex items-center gap-2 rounded-xl bg-marigold-400 px-4 py-2.5 text-xs font-bold text-ink-900 transition hover:bg-marigold-300">Find requirements <ArrowRight className="h-4 w-4" /></Link>
                <Link to="/vendor/quotations" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"><FileText className="h-4 w-4" /> Quotations</Link>
                <Link to="/vendor/earnings" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"><Wallet className="h-4 w-4" /> Earnings</Link>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 lg:min-w-[360px]">
              {[
                ['Open RFQs', k.openRfqs ?? 0],
                ['Quotations', k.quotations ?? 0],
                ['Orders', k.orders ?? 0],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl border border-white/10 bg-white/[0.05] p-3">
                  <p className="font-display text-2xl font-semibold">{value}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/40">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Open RFQs" value={k.openRfqs ?? 0} icon={<ClipboardList className="h-5 w-5" />} hint="Ready for quotation" />
          <StatCard label="Submitted quotations" value={k.quotations ?? 0} icon={<FileText className="h-5 w-5" />} hint="Awaiting school decision" />
          <StatCard label="Orders" value={k.orders ?? 0} icon={<ShoppingCart className="h-5 w-5" />} hint="All time" />
          <StatCard label="Pending settlements" value={k.pendingSettlements ?? 0} icon={<Wallet className="h-5 w-5" />} hint="Payouts in progress" />
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-ink-900">Recent orders</h3>
                <p className="mt-1 text-xs text-ink-400">Your latest confirmed school orders.</p>
              </div>
              <Link to="/vendor/orders" className="link-arrow text-xs">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
            <DataState isEmpty={recentOrders.length === 0} emptyText="No orders yet">
              <Table head={['Order', 'Status', 'Payment', 'Total', 'Created']} toolbar={false}>
                {recentOrders.map((o: any) => (
                  <tr key={o.id} className="hover:bg-ink-50/60">
                    <td className="px-4 py-3 font-medium text-ink-800">{o.orderNo}</td>
                    <td className="px-4 py-3"><Badge status={o.status} /></td>
                    <td className="px-4 py-3"><Badge status={o.paymentStatus} /></td>
                    <td className="px-4 py-3 text-ink-600">{inr(o.totalPaise)}</td>
                    <td className="px-4 py-3 text-ink-500">{fmtDate(o.createdAt)}</td>
                  </tr>
                ))}
              </Table>
            </DataState>
          </div>

          <Card className="p-5 sm:p-6">
            <h3 className="font-semibold text-ink-900">Keep momentum</h3>
            <p className="mt-1 text-xs text-ink-400">The fastest paths to your next order.</p>
            <div className="mt-5 space-y-2">
              {[
                { to: '/vendor/catalog', label: 'Keep your catalog current', desc: 'Products and pricing', icon: Package },
                { to: '/vendor/requirements', label: 'Quote open requirements', desc: `${k.openRfqs ?? 0} available`, icon: ClipboardList },
                { to: '/vendor/schools', label: 'Grow school relationships', desc: 'Linked schools', icon: Store },
                { to: '/vendor/settlements', label: 'Track settlements', desc: `${k.pendingSettlements ?? 0} pending`, icon: Receipt },
              ].map((item) => (
                <Link key={item.label} to={item.to} className="flex items-center gap-3 rounded-xl border border-ink-100 p-3 transition hover:border-brand-200 hover:bg-brand-50/30">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700"><item.icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-800">{item.label}</p>
                    <p className="text-[11px] text-ink-400">{item.desc}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-300" />
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </DataState>
    </div>
  );
}
