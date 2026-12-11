import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, ShieldOff, Trash2 } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, fmtDateTime, inr } from '../../lib/format';
import {
  Badge, Button, Card, ConfirmModal, DataState, ErrorNote, Field, Input, Modal, PageHeader, Pagination, PromptModal, Select, Table, Textarea,
} from '../../components/ui';
import type { Meta } from '../../lib/types';
import { useAuth } from '../../store/auth';

export function AdminAccess() {
  const qc = useQueryClient();
  const blocks = useQuery({ queryKey: ['admin-blocks'], queryFn: () => api.get<any[]>('/admin/blocks') });
  const blocklist = useQuery({ queryKey: ['admin-blocklist'], queryFn: () => api.get<any[]>('/admin/blocklist') });
  const [form, setForm] = useState({ entityType: 'SCHOOL', entityId: '', value: '', action: 'BLOCK', mode: 'FREEZE_ORDERS', reason: '' });
  const [blForm, setBlForm] = useState({ type: 'EMAIL', value: '', reason: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function block(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.post('/admin/blocks', { ...form, entityId: form.entityId || undefined, value: form.value || undefined });
      qc.invalidateQueries({ queryKey: ['admin-blocks'] });
      qc.invalidateQueries({ queryKey: ['admin-blocklist'] });
      setForm({ entityType: 'SCHOOL', entityId: '', value: '', action: 'BLOCK', mode: 'FREEZE_ORDERS', reason: '' });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not apply block');
    } finally {
      setBusy(false);
    }
  }

  async function addBlocklist(e: FormEvent) {
    e.preventDefault();
    await api.post('/admin/blocklist', blForm);
    setBlForm({ type: 'EMAIL', value: '', reason: '' });
    qc.invalidateQueries({ queryKey: ['admin-blocklist'] });
  }

  async function removeBlocklist(id: string) {
    await api.del(`/admin/blocklist/${id}`);
    qc.invalidateQueries({ queryKey: ['admin-blocklist'] });
  }

  return (
    <div>
      <PageHeader title="Access & blocks" subtitle="Block schools, vendors, users, vacancies and public identifiers. Unblocking restores access." />

      <Card className="mb-5 p-5">
        <h3 className="font-semibold text-ink-900">Apply a block / unblock</h3>
        <form onSubmit={block} className="mt-3 grid gap-3 md:grid-cols-3">
          {err && <div className="md:col-span-3"><ErrorNote>{err}</ErrorNote></div>}
          <Field label="Entity type">
            <Select value={form.entityType} onChange={(e) => setForm((f) => ({ ...f, entityType: e.target.value }))}>
              {['SCHOOL', 'VENDOR', 'USER', 'VACANCY', 'CATALOG_ITEM', 'ORDER', 'PAYMENT', 'SETTLEMENT', 'EMAIL', 'PHONE', 'IP'].map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="Entity ID (record UUID)"><Input value={form.entityId} onChange={(e) => setForm((f) => ({ ...f, entityId: e.target.value }))} placeholder="For record blocks" /></Field>
          <Field label="Value (email / phone / IP)"><Input value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} placeholder="For identifier blocks" /></Field>
          <Field label="Action">
            <Select value={form.action} onChange={(e) => setForm((f) => ({ ...f, action: e.target.value }))}>
              <option value="BLOCK">Block</option>
              <option value="UNBLOCK">Unblock</option>
            </Select>
          </Field>
          <Field label="Mode">
            <Select value={form.mode} onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value }))}>
              <option value="FREEZE_ORDERS">Freeze running orders</option>
              <option value="LET_ORDERS_FINISH">Let orders finish</option>
              <option value="NONE">No order change</option>
            </Select>
          </Field>
          <Field label="Reason (required)"><Input required value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} /></Field>
          <div className="flex items-end md:col-span-3"><Button type="submit" loading={busy}><ShieldOff className="h-4 w-4" /> Apply</Button></div>
        </form>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="font-semibold text-ink-900">Block history</h3>
          <div className="mt-3">
            <DataState loading={blocks.isLoading} error={blocks.error} isEmpty={!blocks.isLoading && (blocks.data?.data ?? []).length === 0} emptyText="No blocks recorded">
              <Table head={['Entity', 'Action', 'Reason', 'At']}>
                {(blocks.data?.data ?? []).map((b: any) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 text-ink-600">{b.entityType}{b.entityId ? <span className="block text-xs text-ink-400">{b.entityId.slice(0, 8)}…</span> : null}</td>
                    <td className="px-4 py-3"><Badge status={b.action === 'BLOCK' ? 'BLOCKED' : 'ACTIVE'}>{b.action}</Badge></td>
                    <td className="px-4 py-3 text-sm text-ink-500">{b.reason}</td>
                    <td className="px-4 py-3 text-ink-500">{fmtDateTime(b.at)}</td>
                  </tr>
                ))}
              </Table>
            </DataState>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold text-ink-900">Blocklist (public forms)</h3>
          <form onSubmit={addBlocklist} className="mt-3 grid grid-cols-[110px_1fr_auto] gap-2">
            <Select value={blForm.type} onChange={(e) => setBlForm((f) => ({ ...f, type: e.target.value }))}>
              <option value="EMAIL">Email</option>
              <option value="PHONE">Phone</option>
              <option value="IP">IP</option>
            </Select>
            <Input required placeholder="Value" value={blForm.value} onChange={(e) => setBlForm((f) => ({ ...f, value: e.target.value }))} />
            <Button type="submit"><Plus className="h-4 w-4" /></Button>
          </form>
          <div className="mt-3">
            <DataState loading={blocklist.isLoading} error={blocklist.error} isEmpty={!blocklist.isLoading && (blocklist.data?.data ?? []).length === 0} emptyText="Blocklist is empty">
              <Table head={['Type', 'Value', 'Reason', '']}>
                {(blocklist.data?.data ?? []).map((b: any) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3"><Badge>{b.type}</Badge></td>
                    <td className="px-4 py-3 text-ink-600">{b.value}</td>
                    <td className="px-4 py-3 text-sm text-ink-500">{b.reason ?? '—'}</td>
                    <td className="px-4 py-3"><Button variant="ghost" onClick={() => removeBlocklist(b.id)}><Trash2 className="h-4 w-4" /></Button></td>
                  </tr>
                ))}
              </Table>
            </DataState>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function AdminAdmins() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-admins'], queryFn: () => api.get<any[]>('/admin/admins') });
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'ADMIN', permissions: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [permissionsTarget, setPermissionsTarget] = useState<any>(null);
  const isSuper = user?.role === 'SUPER_ADMIN';

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.post('/admin/admins', {
        ...form,
        permissions: form.permissions.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setForm({ name: '', email: '', password: '', role: 'ADMIN', permissions: '' });
      qc.invalidateQueries({ queryKey: ['admin-admins'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create admin');
    } finally {
      setBusy(false);
    }
  }

  async function editPermissions(row: any, value: string) {
    await api.put(`/admin/admins/${row.id}/permissions`, { permissions: value.split(',').map((s) => s.trim()).filter(Boolean) });
    qc.invalidateQueries({ queryKey: ['admin-admins'] });
  }

  return (
    <div>
      <PageHeader title="Admin users" subtitle="Platform administrators and granular permissions." />
      {isSuper && (
        <Card className="mb-5 p-5">
          <h3 className="font-semibold text-ink-900">Create admin</h3>
          <form onSubmit={create} className="mt-3 grid gap-3 md:grid-cols-3">
            {err && <div className="md:col-span-3"><ErrorNote>{err}</ErrorNote></div>}
            <Field label="Name"><Input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
            <Field label="Email"><Input type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
            <Field label="Password"><Input type="password" minLength={8} required value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} /></Field>
            <Field label="Role">
              <Select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
                <option value="ADMIN">Admin</option>
                <option value="SUPER_ADMIN">Super admin</option>
              </Select>
            </Field>
            <Field label="Permissions (comma separated)"><Input value={form.permissions} onChange={(e) => setForm((f) => ({ ...f, permissions: e.target.value }))} placeholder="manage_schools, manage_vendors" /></Field>
            <div className="flex items-end"><Button type="submit" loading={busy}>Create</Button></div>
          </form>
        </Card>
      )}
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No admins">
        <Table head={['Name', 'Email', 'Role', 'Permissions', 'Last login', '']}>
          {(data?.data ?? []).map((a: any) => (
            <tr key={a.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{a.name}</td>
              <td className="px-4 py-3 text-ink-600">{a.email}</td>
              <td className="px-4 py-3"><Badge status={a.role === 'SUPER_ADMIN' ? 'ACTIVE' : 'PENDING'}>{a.role}</Badge></td>
              <td className="px-4 py-3 text-xs text-ink-500">{(a.permissions ?? []).join(', ') || '—'}</td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(a.lastLoginAt)}</td>
              <td className="px-4 py-3">{isSuper && <Button variant="secondary" onClick={() => setPermissionsTarget(a)}>Edit permissions</Button>}</td>
            </tr>
          ))}
        </Table>
      </DataState>

      <PromptModal
        open={Boolean(permissionsTarget)}
        onClose={() => setPermissionsTarget(null)}
        title="Edit permissions"
        label="Permissions (comma separated)"
        defaultValue={(permissionsTarget?.permissions ?? []).join(', ')}
        placeholder="manage_schools, manage_vendors"
        confirmLabel="Save permissions"
        required={false}
        onConfirm={(value) => editPermissions(permissionsTarget, value)}
      />
    </div>
  );
}

export function AdminCms() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-cms'], queryFn: () => api.get<any[]>('/admin/cms/pages') });
  const [editing, setEditing] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [err, setErr] = useState<string | null>(null);

  function openEdit(page: any) {
    setEditing(page);
    setTitle(page.title);
    setContent(JSON.stringify(page.content, null, 2));
  }

  async function save() {
    setErr(null);
    try {
      const parsed = JSON.parse(content);
      await api.put(`/admin/cms/pages/${editing.slug}`, { title, content: parsed, status: 'PUBLISHED' });
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['admin-cms'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Invalid JSON or save failed');
    }
  }

  return (
    <div>
      <PageHeader title="Website CMS" subtitle="Edit public website content stored as JSON." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No CMS pages">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.data ?? []).map((p: any) => (
            <Card key={p.id} className="p-5">
              <p className="text-xs uppercase tracking-wide text-ink-400">{p.slug}</p>
              <h3 className="mt-1 font-semibold text-ink-900">{p.title}</h3>
              <Badge status={p.status} className="mt-2" />
              <div className="mt-3"><Button variant="secondary" onClick={() => openEdit(p)}>Edit content</Button></div>
            </Card>
          ))}
        </div>
      </DataState>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit ${editing?.slug ?? ''}`} wide footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save</Button></>}>
        <div className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Content (JSON)"><Textarea rows={16} className="font-mono text-xs" value={content} onChange={(e) => setContent(e.target.value)} /></Field>
        </div>
      </Modal>
    </div>
  );
}

export function AdminAudit() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-audit', page],
    queryFn: () => api.get<any[]>(`/admin/audit-logs${buildQuery({ page, limit: 15 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 15, total: 0 }) as Meta;

  return (
    <div>
      <PageHeader title="Audit logs" subtitle="Every sensitive action with before and after values." />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No audit entries">
        <Table head={['Action', 'Entity', 'Actor role', 'IP', 'At']}>
          {(data?.data ?? []).map((l: any) => (
            <tr key={l.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{l.action}</td>
              <td className="px-4 py-3 text-ink-600">{l.entity}{l.entityId ? <span className="block text-xs text-ink-400">{l.entityId.slice(0, 8)}…</span> : null}</td>
              <td className="px-4 py-3"><Badge>{l.role ?? 'system'}</Badge></td>
              <td className="px-4 py-3 font-mono text-xs text-ink-500">{l.ip ?? '—'}</td>
              <td className="px-4 py-3 text-ink-500">{fmtDateTime(l.at)}</td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}

export function AdminUsers() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [link, setLink] = useState<string | null>(null);
  const [logoutTarget, setLogoutTarget] = useState<any>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['admin-users', q, role, page],
    queryFn: () => api.get<any[]>(`/admin/users${buildQuery({ q, role, page, limit: 15 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 15, total: 0 }) as Meta;

  async function forceLogout(id: string) {
    await api.post(`/admin/users/${id}/force-logout`, { global: false });
    qc.invalidateQueries({ queryKey: ['admin-users'] });
  }

  async function resetCredentials(id: string, action: 'reset_password' | 'resend_invite') {
    const res = await api.post<any>(`/admin/users/${id}/reset-credentials`, { action });
    if (res.data?.link) setLink(res.data.link);
  }

  return (
    <div>
      <PageHeader title="Users" subtitle="All platform users. Force logout or issue a reset link." />
      {link && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-marigold-50 px-4 py-2 text-sm text-marigold-800">
          <span>Dev action link ready.</span>
          <a href={link} className="font-medium underline">{link}</a>
          <button onClick={() => setLink(null)} className="text-xs">Dismiss</button>
        </div>
      )}
      <Card className="mb-4 p-3">
        <div className="flex flex-wrap gap-2">
          <Input placeholder="Search name or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="max-w-xs" />
          <Select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="max-w-[200px]">
            <option value="">All roles</option>
            {['SUPER_ADMIN', 'ADMIN', 'SCHOOL_ADMIN', 'VENDOR_OWNER', 'VENDOR_STAFF', 'APPLICANT'].map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
          </Select>
        </div>
      </Card>
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No users found">
        <Table head={['User', 'Role', 'Tenant', 'Status', 'Last login', 'Actions']}>
          {(data?.data ?? []).map((u: any) => (
            <tr key={u.id} className="hover:bg-ink-50">
              <td className="px-4 py-3"><p className="font-medium text-ink-700">{u.name}</p><p className="text-xs text-ink-400">{u.email}</p></td>
              <td className="px-4 py-3"><Badge>{u.role}</Badge></td>
              <td className="px-4 py-3 font-mono text-xs text-ink-500">{u.schoolId ? 'school' : u.vendorId ? 'vendor' : '—'}</td>
              <td className="px-4 py-3"><Badge status={u.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(u.lastLoginAt)}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1.5">
                  <Button variant="secondary" onClick={() => setLogoutTarget(u)}>Force logout</Button>
                  <Button variant="ghost" onClick={() => resetCredentials(u.id, 'reset_password')}>Reset link</Button>
                  {!u.isActive && <Button variant="ghost" onClick={() => resetCredentials(u.id, 'resend_invite')}>Resend invite</Button>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>

      <ConfirmModal
        open={Boolean(logoutTarget)}
        onClose={() => setLogoutTarget(null)}
        title="Force sign-out"
        confirmLabel="Sign out user"
        danger
        onConfirm={() => forceLogout(logoutTarget.id)}
      >
        <p>Sign <span className="font-semibold text-ink-800">{logoutTarget?.name}</span> out of every device? They will need to sign in again.</p>
      </ConfirmModal>
    </div>
  );
}

export function AdminSystem() {
  const qc = useQueryClient();
  const flags = useQuery({ queryKey: ['admin-flags'], queryFn: () => api.get<any[]>('/admin/feature-flags') });
  const settings = useQuery({ queryKey: ['admin-settings'], queryFn: () => api.get<any[]>('/admin/settings') });
  const [flag, setFlag] = useState({ key: '', scope: 'GLOBAL', enabled: true });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const maintenance = (settings.data?.data ?? []).find((s: any) => s.key === 'maintenance')?.value ?? { enabled: false, message: '' };
  const moderation = (settings.data?.data ?? []).find((s: any) => s.key === 'vacancy_moderation')?.value ?? { enabled: false };

  async function saveMaintenance(enabled: boolean) {
    setBusy('maintenance');
    try {
      await api.put('/admin/settings/maintenance', { enabled, message: message || maintenance.message || undefined });
      qc.invalidateQueries({ queryKey: ['admin-settings'] });
    } finally {
      setBusy(null);
    }
  }

  async function saveModeration(enabled: boolean) {
    setBusy('moderation');
    try {
      await api.put('/admin/settings/vacancy_moderation', { value: { enabled } });
      qc.invalidateQueries({ queryKey: ['admin-settings'] });
    } finally {
      setBusy(null);
    }
  }

  async function toggleFlag(f: any) {
    await api.put('/admin/feature-flags', { key: f.key, scope: f.scope, scopeId: f.scopeId, enabled: !f.enabled });
    qc.invalidateQueries({ queryKey: ['admin-flags'] });
  }

  async function addFlag(e: FormEvent) {
    e.preventDefault();
    await api.put('/admin/feature-flags', flag);
    setFlag({ key: '', scope: 'GLOBAL', enabled: true });
    qc.invalidateQueries({ queryKey: ['admin-flags'] });
  }

  return (
    <div>
      <PageHeader title="System settings" subtitle="Maintenance mode, vacancy moderation and feature flags." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="font-semibold text-ink-900">Maintenance mode</h3>
          <p className="mt-1 text-sm text-ink-500">Currently <span className="font-medium">{maintenance.enabled ? 'enabled' : 'disabled'}</span>.</p>
          <div className="mt-3"><Field label="Message shown to users"><Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder={maintenance.message ?? 'Scheduled maintenance'} /></Field></div>
          <div className="mt-3 flex gap-2">
            <Button onClick={() => saveMaintenance(true)} loading={busy === 'maintenance'}>Enable</Button>
            <Button variant="secondary" onClick={() => saveMaintenance(false)}>Disable</Button>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold text-ink-900">Vacancy moderation</h3>
          <p className="mt-1 text-sm text-ink-500">When enabled, school vacancies need admin approval before going live.</p>
          <p className="mt-1 text-sm text-ink-500">Currently <span className="font-medium">{moderation.enabled ? 'enabled' : 'disabled'}</span>.</p>
          <div className="mt-3 flex gap-2">
            <Button onClick={() => saveModeration(true)} loading={busy === 'moderation'}>Enable</Button>
            <Button variant="secondary" onClick={() => saveModeration(false)}>Disable</Button>
          </div>
        </Card>
      </div>

      <Card className="mt-5 p-5">
        <h3 className="font-semibold text-ink-900">Feature flags</h3>
        <form onSubmit={addFlag} className="mt-3 flex flex-wrap items-end gap-2">
          <Field label="Key"><Input required value={flag.key} onChange={(e) => setFlag((f) => ({ ...f, key: e.target.value }))} placeholder="new_vendor_onboarding" /></Field>
          <Field label="Scope">
            <Select value={flag.scope} onChange={(e) => setFlag((f) => ({ ...f, scope: e.target.value }))}>
              <option value="GLOBAL">Global</option>
              <option value="SCHOOL">School</option>
              <option value="VENDOR">Vendor</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2 pb-2 text-sm text-ink-600"><input type="checkbox" checked={flag.enabled} onChange={(e) => setFlag((f) => ({ ...f, enabled: e.target.checked }))} /> Enabled</label>
          <Button type="submit"><Plus className="h-4 w-4" /> Add / update</Button>
        </form>
        <div className="mt-3">
          <DataState loading={flags.isLoading} error={flags.error} isEmpty={!flags.isLoading && (flags.data?.data ?? []).length === 0} emptyText="No feature flags">
            <Table head={['Key', 'Scope', 'Enabled', '']}>
              {(flags.data?.data ?? []).map((f: any) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 font-medium text-ink-700">{f.key}</td>
                  <td className="px-4 py-3 text-ink-600">{f.scope}{f.scopeId ? ` · ${f.scopeId.slice(0, 8)}…` : ''}</td>
                  <td className="px-4 py-3"><Badge status={f.enabled ? 'ACTIVE' : 'INACTIVE'} /></td>
                  <td className="px-4 py-3"><Button variant="ghost" onClick={() => toggleFlag(f)}>Toggle</Button></td>
                </tr>
              ))}
            </Table>
          </DataState>
        </div>
      </Card>
    </div>
  );
}

export function AdminReports() {
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-reports'], queryFn: () => api.get<any>('/admin/reports/summary') });
  const r = data?.data;

  return (
    <div>
      <PageHeader title="Reports" subtitle="Orders, revenue and hiring summaries across the platform." />
      <DataState loading={isLoading} error={error}>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="font-semibold text-ink-900">Orders by status</h3>
            <div className="mt-3">
              <Table head={['Status', 'Orders', 'Value']}>
                {(r?.byStatus ?? []).map((s: any) => (
                  <tr key={s.status}>
                    <td className="px-4 py-3"><Badge status={s.status} /></td>
                    <td className="px-4 py-3 text-ink-600">{s._count?._all ?? 0}</td>
                    <td className="px-4 py-3 text-ink-600">{inr(s._sum?.totalPaise ?? 0)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="font-semibold text-ink-900">Top schools</h3>
            <div className="mt-3">
              <Table head={['School', 'Orders', 'Value']}>
                {(r?.bySchool ?? []).map((s: any) => (
                  <tr key={s.school_id}>
                    <td className="px-4 py-3 text-ink-600">{s.name}</td>
                    <td className="px-4 py-3 text-ink-600">{Number(s.orders)}</td>
                    <td className="px-4 py-3 text-ink-600">{inr(s.total)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </Card>
          <Card className="p-5 lg:col-span-2">
            <h3 className="font-semibold text-ink-900">Top vendors</h3>
            <div className="mt-3">
              <Table head={['Vendor', 'Orders', 'Value']}>
                {(r?.byVendor ?? []).map((v: any) => (
                  <tr key={v.vendor_id}>
                    <td className="px-4 py-3 text-ink-600">{v.business_name}</td>
                    <td className="px-4 py-3 text-ink-600">{Number(v.orders)}</td>
                    <td className="px-4 py-3 text-ink-600">{inr(v.total)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </Card>
        </div>
      </DataState>
    </div>
  );
}
