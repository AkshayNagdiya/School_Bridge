import { useQuery } from '@tanstack/react-query';
import { Briefcase, ClipboardList, Receipt, ShoppingCart, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { Badge, Card, DataState, PageHeader, StatCard, Table } from '../../components/ui';

export default function SchoolDashboard() {
  const { data, isLoading, error } = useQuery({ queryKey: ['school-dashboard'], queryFn: () => api.get<any>('/school/dashboard') });
  const k = data?.data?.kpis ?? {};

  return (
    <div>
      <PageHeader title="School dashboard" subtitle="Your procurement and hiring at a glance." />
      <DataState loading={isLoading} error={error}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <StatCard label="Orders" value={k.orders ?? 0} icon={<ShoppingCart className="h-5 w-5" />} />
          <StatCard label="Open requirements" value={k.pendingRfqs ?? 0} icon={<ClipboardList className="h-5 w-5" />} />
          <StatCard label="Published vacancies" value={k.publishedVacancies ?? 0} icon={<Briefcase className="h-5 w-5" />} />
          <StatCard label="Applications" value={k.applications ?? 0} icon={<Users className="h-5 w-5" />} />
          <StatCard label="Unpaid invoices" value={k.unpaidInvoices ?? 0} icon={<Receipt className="h-5 w-5" />} />
        </div>
        <Card className="mt-6 p-5">
          <h3 className="font-semibold text-slate-900">Recent orders</h3>
          <div className="mt-3">
            <DataState isEmpty={(data?.data?.recentOrders ?? []).length === 0} emptyText="No orders yet">
              <Table head={['Order', 'Status', 'Payment', 'Total', 'Created']}>
                {(data?.data?.recentOrders ?? []).map((o: any) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-700">{o.orderNo}</td>
                    <td className="px-4 py-3"><Badge status={o.status} /></td>
                    <td className="px-4 py-3"><Badge status={o.paymentStatus} /></td>
                    <td className="px-4 py-3 text-slate-600">{inr(o.totalPaise)}</td>
                    <td className="px-4 py-3 text-slate-500">{fmtDate(o.createdAt)}</td>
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
