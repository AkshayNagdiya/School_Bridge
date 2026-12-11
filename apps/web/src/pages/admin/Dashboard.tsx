import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Briefcase, Building2, ClipboardList, IndianRupee, ShieldCheck, Store, Users, Wallet } from 'lucide-react';
import { api } from '../../lib/api';
import { inr, fmtDate } from '../../lib/format';
import { Badge, Card, DataState, PageHeader, StatCard, Table } from '../../components/ui';

export default function AdminDashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => api.get<any>('/admin/dashboard'),
  });
  const payload = data?.data;
  const k = payload?.kpis ?? {};
  const commission = payload?.commissionByMonth ?? [];
  const maxCommission = Math.max(1, ...commission.map((m: any) => Number(m.totalPaise ?? 0)));

  return (
    <div>
      <PageHeader title="Platform overview" eyebrow="Admin control" subtitle="A live view of commerce, hiring, risk, and the actions that need attention." />

      <DataState loading={isLoading} error={error}>
        <div className="relative overflow-hidden rounded-[24px] bg-ink-900 p-6 text-white shadow-lift sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-bridge-grid opacity-50" />
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-marigold-300">Operating picture</p>
              <h2 className="mt-2 max-w-xl font-display text-3xl font-semibold leading-tight">Keep the platform trustworthy, liquid, and moving.</h2>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to="/admin/placements" className="inline-flex items-center gap-2 rounded-xl bg-marigold-400 px-4 py-2.5 text-xs font-bold text-ink-900 transition hover:bg-marigold-300">Review placements <ArrowRight className="h-4 w-4" /></Link>
                <Link to="/admin/hiring-risk" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"><ShieldCheck className="h-4 w-4" /> Open risk queue</Link>
                <Link to="/admin/settlements" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"><Wallet className="h-4 w-4" /> Settlements</Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[420px]">
              {[
                ['Schools', k.schools ?? 0],
                ['Vendors', k.vendors ?? 0],
                ['Open roles', k.openVacancies ?? 0],
                ['Applications', k.applications ?? 0],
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
          <StatCard label="Total order value" value={inr(k.totalOrderValuePaise)} icon={<IndianRupee className="h-5 w-5" />} hint="Across the platform" />
          <StatCard label="Commission earned" value={inr(k.commissionEarnedPaise)} icon={<Wallet className="h-5 w-5" />} hint="Captured payments" />
          <StatCard label="Pending settlements" value={k.pendingSettlements ?? 0} icon={<ClipboardList className="h-5 w-5" />} hint="Needs review" />
          <StatCard label="New enquiries" value={k.newEnquiries ?? 0} icon={<Users className="h-5 w-5" />} hint="Unhandled" />
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-ink-900">Commission by month</h3>
                <p className="mt-1 text-xs text-ink-400">Captured commission over the recorded period.</p>
              </div>
              <Link to="/admin/transactions" className="link-arrow text-xs">Transactions <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
            <div className="mt-6 flex h-56 items-end gap-3">
              {commission.length === 0 ? (
                <div className="flex h-full w-full items-center justify-center rounded-xl border border-dashed border-ink-200 text-sm text-ink-400">No commission recorded yet</div>
              ) : (
                commission.map((m: any) => (
                  <div key={m.month} className="group flex min-w-0 flex-1 flex-col items-center gap-2">
                    <span className="text-[10px] font-semibold text-ink-400 opacity-0 transition group-hover:opacity-100">{inr(m.totalPaise)}</span>
                    <div
                      className="w-full rounded-t-lg bg-brand-600/80 transition duration-300 group-hover:bg-brand-700"
                      style={{ height: `${Math.max(8, (Number(m.totalPaise ?? 0) / maxCommission) * 100)}%` }}
                      title={`${m.month}: ${inr(m.totalPaise)}`}
                    />
                    <span className="truncate text-[10px] text-ink-400">{m.month}</span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h3 className="font-semibold text-ink-900">Action centre</h3>
            <p className="mt-1 text-xs text-ink-400">Where the platform needs a human decision.</p>
            <div className="mt-5 space-y-2">
              {[
                { to: '/admin/settlements', label: 'Pending settlements', value: k.pendingSettlements ?? 0, icon: Wallet, tone: 'bg-marigold-50 text-marigold-700' },
                { to: '/admin/applications', label: 'Total applications', value: k.applications ?? 0, icon: ClipboardList, tone: 'bg-brand-50 text-brand-700' },
                { to: '/admin/enquiries', label: 'New enquiries', value: k.newEnquiries ?? 0, icon: Users, tone: 'bg-sky-50 text-sky-700' },
                { to: '/admin/vacancies', label: 'Open vacancies', value: k.openVacancies ?? 0, icon: Briefcase, tone: 'bg-ink-100 text-ink-700' },
              ].map((item) => (
                <Link key={item.label} to={item.to} className="flex items-center gap-3 rounded-xl border border-ink-100 p-3 transition hover:border-brand-200 hover:bg-brand-50/30">
                  <span className={`grid h-9 w-9 place-items-center rounded-lg ${item.tone}`}><item.icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink-800">{item.label}</p>
                    <p className="text-[11px] text-ink-400">{item.value} item(s)</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-300" />
                </Link>
              ))}
            </div>
          </Card>
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-semibold text-ink-900">Recent orders</h3>
              <Link to="/admin/orders" className="link-arrow text-xs">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
            <DataState isEmpty={(payload?.recentOrders ?? []).length === 0} emptyText="No orders yet">
              <Table head={['Order', 'Status', 'Total', 'Created']} toolbar={false}>
                {(payload?.recentOrders ?? []).slice(0, 6).map((o: any) => (
                  <tr key={o.id} className="hover:bg-ink-50/60">
                    <td className="px-4 py-3 font-medium text-ink-800">{o.orderNo}</td>
                    <td className="px-4 py-3"><Badge status={o.status} /></td>
                    <td className="px-4 py-3 text-ink-600">{inr(o.totalPaise)}</td>
                    <td className="px-4 py-3 text-ink-500">{fmtDate(o.createdAt)}</td>
                  </tr>
                ))}
              </Table>
            </DataState>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-semibold text-ink-900">Recent applications</h3>
              <Link to="/admin/applications" className="link-arrow text-xs">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
            <DataState isEmpty={(payload?.recentApplications ?? []).length === 0} emptyText="No applications yet">
              <Table head={['Applicant', 'Status', 'Applied']} toolbar={false}>
                {(payload?.recentApplications ?? []).slice(0, 6).map((a: any) => (
                  <tr key={a.id} className="hover:bg-ink-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-800">{a.name}</p>
                      <p className="text-xs text-ink-400">{a.email}</p>
                    </td>
                    <td className="px-4 py-3"><Badge status={a.status} /></td>
                    <td className="px-4 py-3 text-ink-500">{fmtDate(a.appliedAt)}</td>
                  </tr>
                ))}
              </Table>
            </DataState>
          </div>
        </div>
      </DataState>
    </div>
  );
}
