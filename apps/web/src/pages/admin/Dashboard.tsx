import { useQuery } from '@tanstack/react-query';
import { Building2, ClipboardList, IndianRupee, Store, Wallet, Briefcase } from 'lucide-react';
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

  return (
    <div>
      <PageHeader title="Admin dashboard" subtitle="Platform-wide overview of schools, vendors, orders, commission and hiring." />
      <DataState loading={isLoading} error={error}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <StatCard label="Schools" value={k.schools ?? 0} icon={<Building2 className="h-5 w-5" />} />
          <StatCard label="Vendors" value={k.vendors ?? 0} icon={<Store className="h-5 w-5" />} />
          <StatCard label="Orders" value={k.orders ?? 0} icon={<ClipboardList className="h-5 w-5" />} />
          <StatCard label="Total order value" value={inr(k.totalOrderValuePaise)} icon={<IndianRupee className="h-5 w-5" />} />
          <StatCard label="Commission earned" value={inr(k.commissionEarnedPaise)} hint="On captured payments" icon={<Wallet className="h-5 w-5" />} />
          <StatCard label="Pending settlements" value={k.pendingSettlements ?? 0} />
          <StatCard label="Open vacancies" value={k.openVacancies ?? 0} icon={<Briefcase className="h-5 w-5" />} />
          <StatCard label="Applications" value={k.applications ?? 0} hint={`${k.newEnquiries ?? 0} new enquiries`} />
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="font-semibold text-slate-900">Recent orders</h3>
            <div className="mt-3">
              <Table head={['Order', 'Status', 'Total', 'Created']}>
                {(payload?.recentOrders ?? []).map((o: any) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-700">{o.orderNo}</td>
                    <td className="px-4 py-3"><Badge status={o.status} /></td>
                    <td className="px-4 py-3 text-slate-600">{inr(o.totalPaise)}</td>
                    <td className="px-4 py-3 text-slate-500">{fmtDate(o.createdAt)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-semibold text-slate-900">Recent applications</h3>
            <div className="mt-3">
              <Table head={['Applicant', 'Status', 'Applied']}>
                {(payload?.recentApplications ?? []).map((a: any) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-700">{a.name}</p>
                      <p className="text-xs text-slate-400">{a.email}</p>
                    </td>
                    <td className="px-4 py-3"><Badge status={a.status} /></td>
                    <td className="px-4 py-3 text-slate-500">{fmtDate(a.appliedAt)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </Card>
        </div>

        <Card className="mt-6 p-5">
          <h3 className="font-semibold text-slate-900">Commission by month</h3>
          <div className="mt-4 flex flex-wrap gap-4">
            {(payload?.commissionByMonth ?? []).map((m: any) => (
              <div key={m.month} className="rounded-xl border border-slate-200 px-4 py-3">
                <p className="text-xs text-slate-400">{m.month}</p>
                <p className="mt-1 font-semibold text-slate-800">{inr(m.totalPaise)}</p>
              </div>
            ))}
            {(payload?.commissionByMonth ?? []).length === 0 && <p className="text-sm text-slate-400">No commission recorded yet.</p>}
          </div>
        </Card>
      </DataState>
    </div>
  );
}
