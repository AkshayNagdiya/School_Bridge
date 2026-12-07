import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import { Badge, Button, Card, DataState, PageHeader, Table } from '../../components/ui';

export function VendorSchools() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-schools'], queryFn: () => api.get<any[]>('/vendor/schools') });

  async function respond(linkId: string, status: 'ACTIVE' | 'REJECTED' | 'TERMINATED') {
    await api.patch(`/vendor/schools/${linkId}`, { status });
    qc.invalidateQueries({ queryKey: ['vendor-schools'] });
  }

  return (
    <div>
      <PageHeader title="Schools" subtitle="Schools that requested to work with you. Accept to start receiving RFQs." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No school requests yet">
        <Table head={['School', 'City', 'Status', 'Requested', '']}>
          {(data?.data ?? []).map((l: any) => (
            <tr key={l.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{l.school?.name}</td>
              <td className="px-4 py-3 text-slate-600">{l.school?.city ?? '—'}</td>
              <td className="px-4 py-3"><Badge status={l.status} /></td>
              <td className="px-4 py-3 text-slate-500">{fmtDate(l.createdAt)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  {l.status === 'PENDING' && <Button onClick={() => respond(l.id, 'ACTIVE')}>Accept</Button>}
                  {l.status === 'PENDING' && <Button variant="secondary" onClick={() => respond(l.id, 'REJECTED')}>Reject</Button>}
                  {l.status === 'ACTIVE' && <Button variant="ghost" onClick={() => respond(l.id, 'TERMINATED')}>Terminate</Button>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </DataState>
      <Card className="mt-5 p-4 text-sm text-slate-500">
        When you accept a link, the school can send you requirements and you can submit quotations.
      </Card>
    </div>
  );
}
