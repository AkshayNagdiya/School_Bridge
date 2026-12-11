import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { Badge, Button, Card, DataState, ErrorNote, PageHeader, Pagination, PromptModal, Select, Table } from '../../components/ui';
import type { Meta } from '../../lib/types';

export function AdminVacancies() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [rejectTarget, setRejectTarget] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-vacancies', status, page],
    queryFn: () => api.get<any[]>(`/admin/vacancies${buildQuery({ status, page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  async function moderate(row: any, action: 'approve' | 'reject' | 'unpublish' | 'publish', reason?: string) {
    try {
      setErr(null);
      await api.patch(`/admin/vacancies/${row.id}/moderate`, { action, reason });
      qc.invalidateQueries({ queryKey: ['admin-vacancies'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update this vacancy');
    }
  }

  async function reject(row: any, reason: string) {
    await moderate(row, 'reject', reason);
  }

  return (
    <div>
      <PageHeader title="Vacancy moderation" subtitle="Approve, reject or unpublish school vacancies." />
      {err && <div className="mb-4"><ErrorNote>{err}</ErrorNote></div>}
      <Card className="mb-4 p-3">
        <Select className="max-w-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'CLOSED', 'FILLED', 'EXPIRED', 'REJECTED', 'UNPUBLISHED'].map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </Select>
      </Card>
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No vacancies">
        <Table head={['Title', 'School', 'City', 'Applications', 'Status', 'Last date', 'Actions']}>
          {(data?.data ?? []).map((v: any) => (
            <tr key={v.id} className="hover:bg-ink-50">
              <td className="px-4 py-3"><p className="font-medium text-ink-800">{v.title}</p><p className="text-xs text-ink-400">{v.jobType?.replace(/_/g, ' ')}</p></td>
              <td className="px-4 py-3 text-ink-600">{v.school?.name ?? '—'}</td>
              <td className="px-4 py-3 text-ink-600">{v.city ?? '—'}</td>
              <td className="px-4 py-3 text-ink-600">{v.applicationsCount}</td>
              <td className="px-4 py-3"><Badge status={v.status} /></td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(v.lastDate)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1.5">
                  {(v.status === 'PENDING_APPROVAL' || v.status === 'UNPUBLISHED' || v.status === 'DRAFT') && <Button onClick={() => moderate(v, 'approve')}>Approve</Button>}
                  {v.status === 'PENDING_APPROVAL' && <Button variant="danger" onClick={() => setRejectTarget(v)}>Reject</Button>}
                  {v.status === 'PUBLISHED' && <Button variant="secondary" onClick={() => moderate(v, 'unpublish')}>Unpublish</Button>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>

      <PromptModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject vacancy"
        label="Reason for rejection"
        placeholder="Explain what the school needs to change before resubmitting."
        confirmLabel="Reject vacancy"
        multiline
        onConfirm={(reason) => reject(rejectTarget, reason)}
      />
    </div>
  );
}

export function AdminApplications() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-applications', status, page],
    queryFn: () => api.get<any[]>(`/admin/applications${buildQuery({ status, page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  return (
    <div>
      <PageHeader title="Applications" subtitle="Read-only view of applications across all schools." />
      <Card className="mb-4 p-3">
        <Select className="max-w-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          {['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'HIRED', 'REJECTED', 'WITHDRAWN'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
      </Card>
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No applications">
        <Table head={['Applicant', 'Contact', 'Experience', 'Status', 'Applied']}>
          {(data?.data ?? []).map((a: any) => (
            <tr key={a.id} className="hover:bg-ink-50">
              <td className="px-4 py-3"><p className="font-medium text-ink-800">{a.name}</p><p className="text-xs text-ink-400">{a.referenceCode}</p></td>
              <td className="px-4 py-3 text-ink-600">{a.email}<br /><span className="text-xs text-ink-400">{a.phone}</span></td>
              <td className="px-4 py-3 text-ink-600">{a.experienceYears ?? 0} yrs</td>
              <td className="px-4 py-3"><Badge status={a.status} /></td>
              <td className="px-4 py-3 text-ink-500">{fmtDateTime(a.appliedAt)}</td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}

export function AdminEnquiries() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-enquiries', page],
    queryFn: () => api.get<any[]>(`/admin/enquiries${buildQuery({ page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  async function setStatus(row: any, status: string) {
    await api.patch(`/admin/enquiries/${row.id}`, { status });
    qc.invalidateQueries({ queryKey: ['admin-enquiries'] });
  }

  return (
    <div>
      <PageHeader title="Website enquiries" subtitle="Contact and interest form submissions." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No enquiries">
        <Table head={['From', 'Type', 'Message', 'Status', 'Received']}>
          {(data?.data ?? []).map((e: any) => (
            <tr key={e.id} className="hover:bg-ink-50 align-top">
              <td className="px-4 py-3"><p className="font-medium text-ink-800">{e.name}</p><p className="text-xs text-ink-400">{e.email}{e.phone ? ` · ${e.phone}` : ''}</p>{e.organisation && <p className="text-xs text-ink-400">{e.organisation}</p>}</td>
              <td className="px-4 py-3"><Badge>{e.type.replace(/_/g, ' ')}</Badge></td>
              <td className="max-w-xs px-4 py-3 text-sm text-ink-600">{e.message}</td>
              <td className="px-4 py-3">
                <Select value={e.status} onChange={(ev) => setStatus(e, ev.target.value)} className="text-xs">
                  {['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(e.createdAt)}</td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}
