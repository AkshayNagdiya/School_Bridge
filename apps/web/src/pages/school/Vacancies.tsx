import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Download, Lock, Plus, Unlock } from 'lucide-react';
import { api, buildQuery } from '../../lib/api';
import { fmtDate, fmtDateTime, inr } from '../../lib/format';
import {
  Badge, Button, Card, DataState, ErrorNote, Field, Input, Modal, PageHeader, Pagination, Select, Table, Textarea,
} from '../../components/ui';
import { BulkImport } from '../../components/BulkImport';
import type { Meta } from '../../lib/types';

export function SchoolVacancies() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', department: '', subject: '', jobType: 'FULL_TIME', qualification: '', experienceMin: '', experienceMax: '',
    salaryMin: '', salaryMax: '', showSalary: true, openings: '1', city: '', state: '', description: '', responsibilities: '', lastDate: '',
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['school-vacancies', page],
    queryFn: () => api.get<any[]>(`/school/vacancies${buildQuery({ page, limit: 10 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 10, total: 0 }) as Meta;

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.post('/school/vacancies', {
        title: form.title,
        department: form.department || undefined,
        subject: form.subject || undefined,
        jobType: form.jobType,
        qualification: form.qualification || undefined,
        experienceMin: form.experienceMin ? Number(form.experienceMin) : undefined,
        experienceMax: form.experienceMax ? Number(form.experienceMax) : undefined,
        salaryMin: form.salaryMin ? Number(form.salaryMin) : undefined,
        salaryMax: form.salaryMax ? Number(form.salaryMax) : undefined,
        showSalary: form.showSalary,
        openings: Number(form.openings) || 1,
        city: form.city || undefined,
        state: form.state || undefined,
        description: form.description,
        responsibilities: form.responsibilities.split('\n').map((s) => s.trim()).filter(Boolean),
        lastDate: new Date(form.lastDate).toISOString(),
      });
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['school-vacancies'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create vacancy');
    } finally {
      setBusy(false);
    }
  }

  async function action(id: string, kind: 'publish' | 'close') {
    await api.post(`/school/vacancies/${id}/${kind}`, kind === 'close' ? { filled: false } : undefined);
    qc.invalidateQueries({ queryKey: ['school-vacancies'] });
  }

  return (
    <div>
      <PageHeader
        title="Vacancies"
        subtitle="Post teaching and staff roles. Publish to the public jobs page."
        actions={
          <>
            <BulkImport
              templateName="vacancies-template.csv"
              headers={['title', 'jobType', 'department', 'subject', 'qualification', 'experienceMin', 'experienceMax', 'salaryMin', 'salaryMax', 'showSalary', 'openings', 'city', 'state', 'description', 'responsibilities', 'lastDate']}
              sample={[{ title: 'Mathematics Teacher', jobType: 'FULL_TIME', department: 'Senior Secondary', subject: 'Mathematics', qualification: 'M.Sc, B.Ed', experienceMin: '2', experienceMax: '6', salaryMin: '45000', salaryMax: '65000', showSalary: 'true', openings: '2', city: 'Jaipur', state: 'Rajasthan', description: 'Teach mathematics to senior secondary classes and support school assessments.', responsibilities: 'Plan lessons|Assess students|Attend parent meetings', lastDate: '2026-03-31' }]}
              description="Import vacancies from a CSV. Use | between responsibilities. Dates should be YYYY-MM-DD. Each row is created as a vacancy."
              onImport={async (rows) => {
                const failed: Array<{ row: number; message: string }> = [];
                let success = 0;
                for (const [index, row] of rows.entries()) {
                  try {
                    const lastDate = new Date(row.lastDate);
                    if (Number.isNaN(lastDate.getTime())) throw new Error('lastDate must be a valid date (YYYY-MM-DD)');
                    await api.post('/school/vacancies', {
                      title: row.title,
                      department: row.department || undefined,
                      subject: row.subject || undefined,
                      jobType: ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'VISITING'].includes(row.jobType) ? row.jobType : 'FULL_TIME',
                      qualification: row.qualification || undefined,
                      experienceMin: row.experienceMin ? Number(row.experienceMin) : undefined,
                      experienceMax: row.experienceMax ? Number(row.experienceMax) : undefined,
                      salaryMin: row.salaryMin ? Number(row.salaryMin) : undefined,
                      salaryMax: row.salaryMax ? Number(row.salaryMax) : undefined,
                      showSalary: row.showSalary ? !['false', '0', 'no'].includes(row.showSalary.toLowerCase()) : true,
                      openings: Number(row.openings) || 1,
                      city: row.city || undefined,
                      state: row.state || undefined,
                      description: row.description,
                      responsibilities: row.responsibilities ? row.responsibilities.split('|').map((value) => value.trim()).filter(Boolean) : [],
                      lastDate: lastDate.toISOString(),
                    });
                    success += 1;
                  } catch (e) {
                    failed.push({ row: index + 2, message: e instanceof Error ? e.message : 'Could not create vacancy' });
                  }
                }
                qc.invalidateQueries({ queryKey: ['school-vacancies'] });
                return { success, failed };
              }}
            />
            <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Post vacancy</Button>
          </>
        }
      />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No vacancies yet">
        <Table head={['Title', 'Type', 'Openings', 'Last date', 'Status', '']}>
          {(data?.data ?? []).map((v: any) => (
            <tr key={v.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-medium text-ink-700">{v.title}<br /><span className="text-xs text-ink-400">{v.department ?? v.subject ?? ''}</span></td>
              <td className="px-4 py-3 text-ink-600">{v.jobType}</td>
              <td className="px-4 py-3 text-ink-600">{v.openings}</td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(v.lastDate)}</td>
              <td className="px-4 py-3"><Badge status={v.status} /></td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  <Link to={`/school/vacancies/${v.id}`} className="text-sm font-medium text-brand-700 hover:underline">Open →</Link>
                  {['DRAFT', 'CLOSED'].includes(v.status) && <Button variant="ghost" onClick={() => action(v.id, 'publish')}>Publish</Button>}
                  {['PUBLISHED', 'PENDING_APPROVAL'].includes(v.status) && <Button variant="ghost" onClick={() => action(v.id, 'close')}>Close</Button>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Post a vacancy" wide footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button form="vac-form" type="submit" loading={busy}>Create</Button></>}>
        <form id="vac-form" onSubmit={create} className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title"><Input required value={form.title} onChange={(e) => set('title', e.target.value)} /></Field>
            <Field label="Job type">
              <Select value={form.jobType} onChange={(e) => set('jobType', e.target.value)}>
                {['FULL_TIME', 'PART_TIME', 'CONTRACT', 'VISITING'].map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
              </Select>
            </Field>
            <Field label="Department"><Input value={form.department} onChange={(e) => set('department', e.target.value)} /></Field>
            <Field label="Subject"><Input value={form.subject} onChange={(e) => set('subject', e.target.value)} /></Field>
            <Field label="Qualification"><Input value={form.qualification} onChange={(e) => set('qualification', e.target.value)} /></Field>
            <Field label="Openings"><Input type="number" min={1} value={form.openings} onChange={(e) => set('openings', e.target.value)} /></Field>
            <Field label="Experience min (years)"><Input type="number" value={form.experienceMin} onChange={(e) => set('experienceMin', e.target.value)} /></Field>
            <Field label="Experience max (years)"><Input type="number" value={form.experienceMax} onChange={(e) => set('experienceMax', e.target.value)} /></Field>
            <Field label="Salary min (₹/month)"><Input type="number" value={form.salaryMin} onChange={(e) => set('salaryMin', e.target.value)} /></Field>
            <Field label="Salary max (₹/month)"><Input type="number" value={form.salaryMax} onChange={(e) => set('salaryMax', e.target.value)} /></Field>
            <Field label="City"><Input value={form.city} onChange={(e) => set('city', e.target.value)} /></Field>
            <Field label="State"><Input value={form.state} onChange={(e) => set('state', e.target.value)} /></Field>
            <Field label="Last date"><Input type="date" required value={form.lastDate} onChange={(e) => set('lastDate', e.target.value)} /></Field>
            <label className="flex items-end gap-2 pb-2 text-sm text-ink-600"><input type="checkbox" checked={form.showSalary} onChange={(e) => set('showSalary', e.target.checked)} /> Show salary publicly</label>
          </div>
          <Field label="Description"><Textarea rows={4} required value={form.description} onChange={(e) => set('description', e.target.value)} /></Field>
          <Field label="Responsibilities (one per line)"><Textarea rows={3} value={form.responsibilities} onChange={(e) => set('responsibilities', e.target.value)} /></Field>
        </form>
      </Modal>
    </div>
  );
}

export function SchoolVacancyDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['school-vacancy', id], queryFn: () => api.get<any>(`/school/vacancies/${id}`) });
  const v = data?.data;
  const [editOpen, setEditOpen] = useState(false);
  const [ef, setEf] = useState({ title: '', description: '', lastDate: '', salaryMin: '', salaryMax: '', openings: '', qualification: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!v) return;
    setEf({
      title: v.title ?? '',
      description: v.description ?? '',
      lastDate: v.lastDate ? String(v.lastDate).slice(0, 10) : '',
      salaryMin: v.salaryMin != null ? String(v.salaryMin) : '',
      salaryMax: v.salaryMax != null ? String(v.salaryMax) : '',
      openings: String(v.openings ?? 1),
      qualification: v.qualification ?? '',
    });
  }, [v]);

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.patch(`/school/vacancies/${id}`, {
        title: ef.title,
        description: ef.description,
        lastDate: ef.lastDate ? new Date(ef.lastDate).toISOString() : undefined,
        salaryMin: ef.salaryMin ? Number(ef.salaryMin) : undefined,
        salaryMax: ef.salaryMax ? Number(ef.salaryMax) : undefined,
        openings: Number(ef.openings) || 1,
        qualification: ef.qualification || undefined,
      });
      setEditOpen(false);
      qc.invalidateQueries({ queryKey: ['school-vacancy', id] });
      qc.invalidateQueries({ queryKey: ['school-vacancies'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save vacancy');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Link to="/school/vacancies" className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" /> Back</Link>
      <DataState loading={isLoading} error={error}>
        {v && (
          <>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900">{v.title}</h1>
                <p className="mt-1 text-sm text-ink-500">{v.department ?? v.subject ?? ''} · {v.jobType} · {v.openings} opening(s)</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge status={v.status} />
                <Button variant="secondary" onClick={() => setEditOpen(true)}>Edit</Button>
              </div>
            </div>
            <Card className="mt-5 p-5">
              <h3 className="font-semibold text-ink-900">Job details</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-ink-600">{v.description}</p>
              <div className="mt-4 grid gap-2 text-sm text-ink-600 sm:grid-cols-2">
                <p>Last date: {fmtDate(v.lastDate)}</p>
                <p>Location: {[v.city, v.state].filter(Boolean).join(', ') || '—'}</p>
                <p>Qualification: {v.qualification ?? '—'}</p>
                <p>Experience: {v.experienceMin ?? 0}–{v.experienceMax ?? '∞'} years</p>
              </div>
            </Card>
            <Card className="mt-5 p-5">
              <h3 className="font-semibold text-ink-900">Applications ({v.applications?.length ?? 0})</h3>
              <div className="mt-3">
                <DataState isEmpty={(v.applications ?? []).length === 0} emptyText="No applications yet">
                  <Table head={['Reference', 'Name', 'Email', 'Status', 'Applied', '']}>
                    {(v.applications ?? []).map((a: any) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-mono text-xs text-ink-500">{a.referenceCode}</td>
                        <td className="px-4 py-3 font-medium text-ink-700">{a.name}</td>
                        <td className="px-4 py-3 text-ink-600">{a.email}</td>
                        <td className="px-4 py-3"><Badge status={a.status} /></td>
                        <td className="px-4 py-3 text-ink-500">{fmtDate(a.appliedAt)}</td>
                        <td className="px-4 py-3"><Link to={`/school/applications/${a.id}`} className="text-sm font-medium text-brand-700 hover:underline">Review →</Link></td>
                      </tr>
                    ))}
                  </Table>
                </DataState>
              </div>
            </Card>
          </>
        )}
      </DataState>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit vacancy" wide>
        <form onSubmit={saveEdit} className="space-y-4">
          {err && <div className="rounded-lg bg-clay-50 px-4 py-3 text-sm text-clay-700">{err}</div>}
          <Field label="Title"><Input required value={ef.title} onChange={(e) => setEf((f) => ({ ...f, title: e.target.value }))} /></Field>
          <Field label="Description"><Textarea rows={4} value={ef.description} onChange={(e) => setEf((f) => ({ ...f, description: e.target.value }))} /></Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Last date"><Input type="date" value={ef.lastDate} onChange={(e) => setEf((f) => ({ ...f, lastDate: e.target.value }))} /></Field>
            <Field label="Salary min (₹)"><Input type="number" value={ef.salaryMin} onChange={(e) => setEf((f) => ({ ...f, salaryMin: e.target.value }))} /></Field>
            <Field label="Salary max (₹)"><Input type="number" value={ef.salaryMax} onChange={(e) => setEf((f) => ({ ...f, salaryMax: e.target.value }))} /></Field>
            <Field label="Openings"><Input type="number" min={1} value={ef.openings} onChange={(e) => setEf((f) => ({ ...f, openings: e.target.value }))} /></Field>
            <Field label="Qualification"><Input value={ef.qualification} onChange={(e) => setEf((f) => ({ ...f, qualification: e.target.value }))} /></Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SchoolApplications() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useQuery({
    queryKey: ['school-applications', page],
    queryFn: () => api.get<any[]>(`/school/applications${buildQuery({ page, limit: 15 })}`),
  });
  const meta = (data?.meta ?? { page: 1, limit: 15, total: 0 }) as Meta;

  return (
    <div>
      <PageHeader title="Applications" subtitle="Review candidates across all vacancies." actions={<a href="/api/v1/school/applications/export" className="inline-flex items-center gap-1.5 rounded-lg border border-ink-300 px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"><Download className="h-4 w-4" /> Export CSV</a>} />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No applications yet">
        <Table head={['Reference', 'Candidate', 'Vacancy', 'Status', 'Applied', '']}>
          {(data?.data ?? []).map((a: any) => (
            <tr key={a.id} className="hover:bg-ink-50">
              <td className="px-4 py-3 font-mono text-xs text-ink-500">{a.referenceCode}</td>
              <td className="px-4 py-3 font-medium text-ink-700">
                {a.name}
                <br />
                <span className="inline-flex items-center gap-1 text-xs text-ink-400">
                  {a.contactLocked && <Lock className="h-3 w-3" />}
                  {a.email}
                </span>
              </td>
              <td className="px-4 py-3 text-ink-600">{a.vacancy?.title ?? '—'}</td>
              <td className="px-4 py-3"><Badge status={a.status} /></td>
              <td className="px-4 py-3 text-ink-500">{fmtDate(a.appliedAt)}</td>
              <td className="px-4 py-3"><Link to={`/school/applications/${a.id}`} className="text-sm font-medium text-brand-700 hover:underline">Review →</Link></td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} total={meta.total} limit={meta.limit} onChange={setPage} />
      </DataState>
    </div>
  );
}

export function SchoolApplicationDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['school-application', id], queryFn: () => api.get<any>(`/school/applications/${id}`) });
  const [status, setStatus] = useState('SHORTLISTED');
  const [note, setNote] = useState('');
  const [interviewAt, setInterviewAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [hireOpen, setHireOpen] = useState(false);
  const [hireBusy, setHireBusy] = useState(false);
  const [hireErr, setHireErr] = useState<string | null>(null);
  const [offerFile, setOfferFile] = useState<File | null>(null);
  const [hf, setHf] = useState({ ctc: '', joiningDate: '', notes: '' });
  const a = data?.data;

  useEffect(() => {
    if (!a?.status || ['HIRED', 'WITHDRAWN'].includes(a.status)) return;
    setStatus(a.status === 'APPLIED' ? 'SHORTLISTED' : a.status);
  }, [a?.status, a?.id]);

  async function update(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api.patch(`/school/applications/${id}/status`, {
        status,
        note: note || undefined,
        interviewAt: interviewAt ? new Date(interviewAt).toISOString() : undefined,
      });
      setNote('');
      qc.invalidateQueries({ queryKey: ['school-application', id] });
      qc.invalidateQueries({ queryKey: ['school-applications'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update status');
    } finally {
      setBusy(false);
    }
  }

  async function unlockContact() {
    setErr(null);
    setUnlockBusy(true);
    try {
      await api.post(`/school/applications/${id}/unlock-contact`, {});
      qc.invalidateQueries({ queryKey: ['school-application', id] });
      qc.invalidateQueries({ queryKey: ['school-applications'] });
      qc.invalidateQueries({ queryKey: ['school-wallet'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not unlock contact');
    } finally {
      setUnlockBusy(false);
    }
  }

  async function hire(e: FormEvent) {
    e.preventDefault();
    setHireErr(null);
    if (!offerFile) {
      setHireErr('Upload the signed offer letter to record this hire.');
      return;
    }
    setHireBusy(true);
    try {
      const upload = new FormData();
      upload.append('offer', offerFile);
      const saved = await api.post<{ key: string }>('/school/placements/offer-letter', upload);
      await api.post(`/school/applications/${id}/hire`, {
        annualCtcPaise: Math.round(Number(hf.ctc) * 100),
        offerLetterKey: saved.data.key,
        joiningDate: hf.joiningDate ? new Date(hf.joiningDate).toISOString() : undefined,
        notes: hf.notes || undefined,
      });
      setHireOpen(false);
      setOfferFile(null);
      setHf({ ctc: '', joiningDate: '', notes: '' });
      qc.invalidateQueries({ queryKey: ['school-application', id] });
      qc.invalidateQueries({ queryKey: ['school-applications'] });
      qc.invalidateQueries({ queryKey: ['school-placements'] });
      qc.invalidateQueries({ queryKey: ['school-wallet'] });
    } catch (e) {
      setHireErr(e instanceof Error ? e.message : 'Could not record hire');
    } finally {
      setHireBusy(false);
    }
  }

  return (
    <div>
      <Link to="/school/applications" className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" /> Back</Link>
      <DataState loading={isLoading} error={error}>
        {a && (
          <>
            <div className="mt-4 flex flex-wrap justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-ink-900">{a.name}</h1>
                <p className="inline-flex items-center gap-2 text-sm text-ink-500">
                  {a.contactLocked && <Lock className="h-3.5 w-3.5 text-marigold-500" />}
                  {a.email} · {a.phone}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge status={a.status} />
                {a.contactLocked && (
                  <Button onClick={unlockContact} loading={unlockBusy} variant="secondary">
                    <Unlock className="h-4 w-4" /> Unlock contact
                  </Button>
                )}
              </div>
            </div>
            {a.contactLocked && (
              <Card className="mt-4 border-marigold-200 bg-marigold-50 p-4">
                <p className="text-sm text-marigold-800">
                  Candidate email, phone and resume are masked. Unlocking deducts the one-time contact fee from your hiring wallet.
                </p>
              </Card>
            )}
            <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
              <div className="space-y-5">
                <Card className="p-5">
                  <h3 className="font-semibold text-ink-900">Candidate</h3>
                  <div className="mt-3 grid gap-2 text-sm text-ink-600 sm:grid-cols-2">
                    <p>Vacancy: {a.vacancy?.title ?? '—'}</p>
                    <p>Reference: {a.referenceCode}</p>
                    <p>Qualification: {a.qualification ?? '—'}</p>
                    <p>Experience: {a.experienceYears ?? 0} years</p>
                    <p>Applied: {fmtDateTime(a.appliedAt)}</p>
                    <p>Interview: {a.interviewAt ? fmtDateTime(a.interviewAt) : '—'}</p>
                  </div>
                  {a.coverNote && <p className="mt-4 whitespace-pre-line rounded-lg bg-ink-50 p-3 text-sm text-ink-600">{a.coverNote}</p>}
                  {a.resumeUrl ? (
                    <a href={a.resumeUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"><Download className="h-4 w-4" /> Download resume</a>
                  ) : (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-ink-400"><Lock className="h-4 w-4" /> Resume available after unlocking contact</p>
                  )}
                </Card>
                {a.placement && (
                  <Card className="border-brand-200 bg-brand-50 p-5">
                    <h3 className="inline-flex items-center gap-2 font-semibold text-brand-900"><CheckCircle2 className="h-4 w-4" /> Placement recorded</h3>
                    <div className="mt-3 grid gap-2 text-sm text-brand-800 sm:grid-cols-2">
                      <p>Annual CTC: {inr(a.placement.annualCtcPaise)}</p>
                      <p>Placement fee: {inr(a.placement.totalPaise)}</p>
                      <p>Joining date: {fmtDate(a.placement.joiningDate)}</p>
                      <p>Status: {a.placement.status}</p>
                    </div>
                  </Card>
                )}
                <Card className="p-5">
                  <h3 className="font-semibold text-ink-900">Status history</h3>
                  <ol className="mt-3 space-y-3">
                    {(a.history ?? []).map((h: any) => (
                      <li key={h.id} className="flex gap-3">
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                        <div>
                          <p className="text-sm text-ink-700">{h.status.replace(/_/g, ' ')}</p>
                          <p className="text-xs text-ink-400">{fmtDateTime(h.at)}{h.note ? ` · ${h.note}` : ''}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Card>
              </div>
              <aside className="space-y-5">
                <Card className="p-5">
                  <h3 className="font-semibold text-ink-900">Update status</h3>
                  {a.status === 'HIRED' ? (
                    <p className="mt-3 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">
                      This candidate is hired. The placement and fee invoice are managed under Placements.
                    </p>
                  ) : (
                    <form onSubmit={update} className="mt-3 space-y-3">
                      {err && <ErrorNote>{err}</ErrorNote>}
                      <Field label="Status">
                        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                          {['SHORTLISTED', 'INTERVIEW', ...(a.contactLocked ? [] : ['OFFERED']), 'REJECTED'].map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                        </Select>
                      </Field>
                      <Field label="Interview at"><Input type="datetime-local" value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} /></Field>
                      <Field label="Note"><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
                      <Button type="submit" className="w-full" loading={busy}>Save</Button>
                    </form>
                  )}
                  {a.status !== 'HIRED' && (
                    <Button className="mt-3 w-full" variant="secondary" onClick={() => setHireOpen(true)}>
                      <CheckCircle2 className="h-4 w-4" /> Record hire
                    </Button>
                  )}
                </Card>
              </aside>
            </div>
          </>
        )}
      </DataState>

      <Modal open={hireOpen} onClose={() => setHireOpen(false)} title="Record a hire" footer={<><Button variant="secondary" onClick={() => setHireOpen(false)}>Cancel</Button><Button form="hire-form" type="submit" loading={hireBusy}>Record hire</Button></>}>
        <form id="hire-form" onSubmit={hire} className="space-y-3">
          {hireErr && <ErrorNote>{hireErr}</ErrorNote>}
          <div className="rounded-lg bg-marigold-50 p-3 text-sm text-marigold-800">
            Recording a hire creates a placement and raises the placement fee invoice. The candidate will be asked to confirm it.
          </div>
          <Field label="Annual CTC (₹)" hint="Required by the platform for placement fee calculation and candidate confirmation.">
            <Input type="number" min={1000} step="1" required value={hf.ctc} onChange={(e) => setHf((f) => ({ ...f, ctc: e.target.value }))} />
          </Field>
          <Field label="Joining date">
            <Input type="date" value={hf.joiningDate} onChange={(e) => setHf((f) => ({ ...f, joiningDate: e.target.value }))} />
          </Field>
          <Field label="Offer letter" hint="Upload the signed offer letter (PDF or Word).">
            <Input type="file" required accept=".pdf,.doc,.docx" onChange={(e) => setOfferFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label="Notes">
            <Textarea rows={3} value={hf.notes} onChange={(e) => setHf((f) => ({ ...f, notes: e.target.value }))} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
