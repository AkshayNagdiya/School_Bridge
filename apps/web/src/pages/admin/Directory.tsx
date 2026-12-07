import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, ShieldCheck, ShieldOff } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import {
  Badge, Button, Card, DataState, ErrorNote, Field, Input, Modal, PageHeader, Pagination, Select, Table,
} from '../../components/ui';
import type { Meta } from '../../lib/types';

function usePaged<T>(key: string, path: string, params: Record<string, unknown>) {
  return useQuery({
    queryKey: [key, params],
    queryFn: () => api.get<T[]>(`${path}${buildQuery(params)}`),
  });
}

export function AdminSchools() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', email: '', phone: '', board: '', contactPerson: '', studentStrength: '', adminName: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const { data, isLoading, error } = usePaged<any>('admin-schools', '/admin/schools', { q, page, limit: 10 });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  function update(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const payload: any = { ...form, studentStrength: form.studentStrength ? Number(form.studentStrength) : undefined };
      const res = await api.post<any>('/admin/schools', payload);
      if (res.data?.inviteToken) {
        window.alert(`School created. Dev invite token: ${res.data.inviteToken}`);
      }
      setOpen(false);
      setForm({ name: '', code: '', email: '', phone: '', board: '', contactPerson: '', studentStrength: '', adminName: '' });
      qc.invalidateQueries({ queryKey: ['admin-schools'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create school');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row: any) {
    const blocking = row.status !== 'BLOCKED';
    const reason = window.prompt(blocking ? 'Reason for blocking this school:' : 'Reason for unblocking this school:');
    if (!reason) return;
    await api.patch(`/admin/schools/${row.id}/status`, { status: blocking ? 'BLOCKED' : 'ACTIVE', reason, mode: 'FREEZE_ORDERS' });
    qc.invalidateQueries({ queryKey: ['admin-schools'] });
  }

  return (
    <div>
      <PageHeader
        title="Schools"
        subtitle="Onboard schools, manage access and block or unblock as needed."
        actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add school</Button>}
      />
      <Card className="mb-4 p-3">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Search by name, code or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
      </Card>

      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No schools yet">
        <Table head={['School', 'Code', 'Contact', 'Students', 'Status', 'Created', 'Actions']}>
          {(data?.data ?? []).map((s: any) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{s.name}</p>
                <p className="text-xs text-slate-400">{s.email}</p>
              </td>
              <td className="px-4 py-3 text-slate-600">{s.code}</td>
              <td className="px-4 py-3 text-slate-600">{s.contactPerson ?? '—'}<br /><span className="text-xs text-slate-400">{s.phone ?? ''}</span></td>
              <td className="px-4 py-3 text-slate-600">{s.studentStrength ?? '—'}</td>
              <td className="px-4 py-3"><Badge status={s.status} /></td>
              <td className="px-4 py-3 text-slate-500">{fmtDate(s.createdAt)}</td>
              <td className="px-4 py-3">
                <Button variant={s.status === 'BLOCKED' ? 'secondary' : 'danger'} onClick={() => toggle(s)}>
                  {s.status === 'BLOCKED' ? <><ShieldCheck className="h-4 w-4" /> Unblock</> : <><ShieldOff className="h-4 w-4" /> Block</>}
                </Button>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Add school" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button form="school-form" type="submit" loading={busy}>Create school</Button></>}>
        <form id="school-form" onSubmit={create} className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="School name"><Input required value={form.name} onChange={(e) => update('name', e.target.value)} /></Field>
            <Field label="School code"><Input required value={form.code} onChange={(e) => update('code', e.target.value)} /></Field>
            <Field label="School email"><Input type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => update('phone', e.target.value)} /></Field>
            <Field label="Board"><Input value={form.board} onChange={(e) => update('board', e.target.value)} placeholder="CBSE / ICSE / State" /></Field>
            <Field label="Contact person"><Input value={form.contactPerson} onChange={(e) => update('contactPerson', e.target.value)} /></Field>
            <Field label="Student strength"><Input type="number" value={form.studentStrength} onChange={(e) => update('studentStrength', e.target.value)} /></Field>
            <Field label="Admin name"><Input value={form.adminName} onChange={(e) => update('adminName', e.target.value)} placeholder="School admin user" /></Field>
          </div>
          <p className="text-xs text-slate-400">An invite email will be sent to the school email so the admin can set a password.</p>
        </form>
      </Modal>
    </div>
  );
}

export function AdminVendors() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ businessName: '', email: '', phone: '', gstNumber: '', panNumber: '', categories: '', serviceAreas: '', ownerName: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const { data, isLoading, error } = usePaged<any>('admin-vendors', '/admin/vendors', { q, page, limit: 10 });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  function update(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.post('/admin/vendors', {
        ...form,
        categories: form.categories.split(',').map((s) => s.trim()).filter(Boolean),
        serviceAreas: form.serviceAreas.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setOpen(false);
      setForm({ businessName: '', email: '', phone: '', gstNumber: '', panNumber: '', categories: '', serviceAreas: '', ownerName: '' });
      qc.invalidateQueries({ queryKey: ['admin-vendors'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create vendor');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(row: any) {
    const blocking = row.status !== 'BLOCKED';
    const reason = window.prompt(blocking ? 'Reason for blocking this vendor:' : 'Reason for unblocking this vendor:');
    if (!reason) return;
    await api.patch(`/admin/vendors/${row.id}/status`, { status: blocking ? 'BLOCKED' : 'ACTIVE', reason, mode: 'FREEZE_ORDERS' });
    qc.invalidateQueries({ queryKey: ['admin-vendors'] });
  }

  async function verifyKyc(row: any) {
    await api.patch(`/admin/vendors/${row.id}`, { kycVerified: !row.kycVerified });
    qc.invalidateQueries({ queryKey: ['admin-vendors'] });
  }

  return (
    <div>
      <PageHeader title="Vendors" subtitle="Verify KYC and manage vendor access across the platform." actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add vendor</Button>} />
      <Card className="mb-4 p-3">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input className="pl-9" placeholder="Search by business name or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
      </Card>
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No vendors yet">
        <Table head={['Vendor', 'Categories', 'KYC', 'Status', 'Actions']}>
          {(data?.data ?? []).map((v: any) => (
            <tr key={v.id} className="hover:bg-slate-50">
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{v.businessName}</p>
                <p className="text-xs text-slate-400">{v.email}</p>
                {v.gstNumber && <p className="text-xs text-slate-400">GST {v.gstNumber}</p>}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">{(v.categories ?? []).map((c: string) => <Badge key={c}>{c}</Badge>)}</div>
              </td>
              <td className="px-4 py-3">
                <button onClick={() => verifyKyc(v)} className={`badge ${v.kycVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                  {v.kycVerified ? 'Verified' : 'Verify'}
                </button>
              </td>
              <td className="px-4 py-3"><Badge status={v.status} /></td>
              <td className="px-4 py-3">
                <Button variant={v.status === 'BLOCKED' ? 'secondary' : 'danger'} onClick={() => toggle(v)}>
                  {v.status === 'BLOCKED' ? 'Unblock' : 'Block'}
                </Button>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Add vendor" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button form="vendor-form" type="submit" loading={busy}>Create vendor</Button></>}>
        <form id="vendor-form" onSubmit={create} className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Business name"><Input required value={form.businessName} onChange={(e) => update('businessName', e.target.value)} /></Field>
            <Field label="Email"><Input type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => update('phone', e.target.value)} /></Field>
            <Field label="GST number"><Input value={form.gstNumber} onChange={(e) => update('gstNumber', e.target.value)} /></Field>
            <Field label="PAN number"><Input value={form.panNumber} onChange={(e) => update('panNumber', e.target.value)} /></Field>
            <Field label="Owner name"><Input value={form.ownerName} onChange={(e) => update('ownerName', e.target.value)} /></Field>
          </div>
          <Field label="Categories (comma separated)"><Input value={form.categories} onChange={(e) => update('categories', e.target.value)} placeholder="Uniforms, Books and stationery" /></Field>
          <Field label="Service areas (comma separated)"><Input value={form.serviceAreas} onChange={(e) => update('serviceAreas', e.target.value)} placeholder="Jaipur, Rajasthan" /></Field>
        </form>
      </Modal>
    </div>
  );
}

export function AdminLinks() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-links'], queryFn: () => api.get<any[]>('/admin/links') });
  const schools = useQuery({ queryKey: ['admin-schools-all'], queryFn: () => api.get<any[]>('/admin/schools?limit=100') });
  const vendors = useQuery({ queryKey: ['admin-vendors-all'], queryFn: () => api.get<any[]>('/admin/vendors?limit=100') });
  const [schoolId, setSchoolId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const [err, setErr] = useState<string | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await api.post('/admin/links', { schoolId, vendorId });
      setSchoolId('');
      setVendorId('');
      qc.invalidateQueries({ queryKey: ['admin-links'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not link');
    }
  }

  return (
    <div>
      <PageHeader title="School–Vendor links" subtitle="Connect schools with the vendors they can buy from." />
      <Card className="mb-4 p-5">
        <form onSubmit={create} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <Field label="School">
            <Select required value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
              <option value="">Select school</option>
              {(schools.data?.data ?? []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Vendor">
            <Select required value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
              <option value="">Select vendor</option>
              {(vendors.data?.data ?? []).map((v: any) => <option key={v.id} value={v.id}>{v.businessName}</option>)}
            </Select>
          </Field>
          <div className="flex items-end"><Button type="submit">Link</Button></div>
        </form>
        {err && <div className="mt-2"><ErrorNote>{err}</ErrorNote></div>}
      </Card>
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No links yet">
        <Table head={['School', 'Vendor', 'Status', 'Linked on']}>
          {(data?.data ?? []).map((l: any) => (
            <tr key={l.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-700">{l.school?.name ?? '—'}</td>
              <td className="px-4 py-3 text-slate-600">{l.vendor?.businessName ?? '—'}</td>
              <td className="px-4 py-3"><Badge status={l.status} /></td>
              <td className="px-4 py-3 text-slate-500">{fmtDate(l.createdAt)}</td>
            </tr>
          ))}
        </Table>
      </DataState>
    </div>
  );
}
