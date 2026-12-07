import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../store/auth';
import { Badge, Button, Card, DataState, ErrorNote, Field, Input, PageHeader } from '../../components/ui';

type Address = { line1?: string; city?: string; state?: string; pincode?: string };

export default function ProfilePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isSchool = user?.role === 'SCHOOL_ADMIN';
  const endpoint = isSchool ? '/school/profile' : '/vendor/profile';
  const { data, isLoading, error } = useQuery({ queryKey: ['profile', endpoint], queryFn: () => api.get<any>(endpoint) });
  const entity = data?.data;

  const [form, setForm] = useState<any>({});
  const [addr, setAddr] = useState<Address>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!entity) return;
    setForm(entity);
    setAddr((entity.address as Address) ?? {});
  }, [entity]);

  function set(k: string, v: unknown) {
    setForm((f: any) => ({ ...f, [k]: v }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      const base = {
        phone: form.phone || undefined,
        contactPerson: form.contactPerson || undefined,
        address: addr,
        logoUrl: form.logoUrl || undefined,
      };
      const payload = isSchool
        ? { name: form.name, board: form.board || undefined, studentStrength: form.studentStrength ? Number(form.studentStrength) : undefined, ...base }
        : { businessName: form.businessName, gstNumber: form.gstNumber || undefined, panNumber: form.panNumber || undefined, ...base, categories: typeof form.categories === 'string' ? form.categories.split(',').map((s: string) => s.trim()).filter(Boolean) : form.categories, serviceAreas: typeof form.serviceAreas === 'string' ? form.serviceAreas.split(',').map((s: string) => s.trim()).filter(Boolean) : form.serviceAreas };
      await api.patch(endpoint, payload);
      setMsg('Profile updated.');
      qc.invalidateQueries({ queryKey: ['profile', endpoint] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save profile');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title={isSchool ? 'School profile' : 'Vendor profile'} subtitle="Keep your public details accurate." actions={entity && <Badge status={entity.status} />} />
      <DataState loading={isLoading} error={error}>
        {entity && (
          <form onSubmit={save} className="grid gap-5 lg:grid-cols-[1fr_320px]">
            <Card className="p-5">
              {msg && <div className="mb-3 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{msg}</div>}
              {err && <div className="mb-3"><ErrorNote>{err}</ErrorNote></div>}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={isSchool ? 'School name' : 'Business name'}><Input required value={form.name ?? form.businessName ?? ''} onChange={(e) => set(isSchool ? 'name' : 'businessName', e.target.value)} /></Field>
                <Field label="Contact person"><Input value={form.contactPerson ?? ''} onChange={(e) => set('contactPerson', e.target.value)} /></Field>
                <Field label="Phone"><Input value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></Field>
                <Field label="Email"><Input value={form.email ?? ''} disabled /></Field>
                {isSchool ? (
                  <>
                    <Field label="Board"><Input value={form.board ?? ''} onChange={(e) => set('board', e.target.value)} /></Field>
                    <Field label="Student strength"><Input type="number" value={form.studentStrength ?? ''} onChange={(e) => set('studentStrength', e.target.value)} /></Field>
                  </>
                ) : (
                  <>
                    <Field label="GST number"><Input value={form.gstNumber ?? ''} onChange={(e) => set('gstNumber', e.target.value)} /></Field>
                    <Field label="PAN number"><Input value={form.panNumber ?? ''} onChange={(e) => set('panNumber', e.target.value)} /></Field>
                    <Field label="Categories (comma separated)"><Input value={Array.isArray(form.categories) ? form.categories.join(', ') : form.categories ?? ''} onChange={(e) => set('categories', e.target.value)} /></Field>
                    <Field label="Service areas (comma separated)"><Input value={Array.isArray(form.serviceAreas) ? form.serviceAreas.join(', ') : form.serviceAreas ?? ''} onChange={(e) => set('serviceAreas', e.target.value)} /></Field>
                  </>
                )}
              </div>

              <h3 className="mt-5 font-semibold text-slate-900">Address</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <Field label="Line 1"><Input value={addr.line1 ?? ''} onChange={(e) => setAddr((a) => ({ ...a, line1: e.target.value }))} /></Field>
                <Field label="City"><Input value={addr.city ?? ''} onChange={(e) => setAddr((a) => ({ ...a, city: e.target.value }))} /></Field>
                <Field label="State"><Input value={addr.state ?? ''} onChange={(e) => setAddr((a) => ({ ...a, state: e.target.value }))} /></Field>
                <Field label="Pincode"><Input value={addr.pincode ?? ''} onChange={(e) => setAddr((a) => ({ ...a, pincode: e.target.value }))} /></Field>
              </div>

              <div className="mt-5"><Field label="Logo URL"><Input value={form.logoUrl ?? ''} onChange={(e) => set('logoUrl', e.target.value)} /></Field></div>
              <div className="mt-5"><Button type="submit" loading={busy}>Save changes</Button></div>
            </Card>

            <aside className="space-y-4">
              <Card className="p-5">
                <h3 className="font-semibold text-slate-900">Account</h3>
                <div className="mt-2 space-y-1 text-sm text-slate-600">
                  <p>Code: <span className="font-medium text-slate-800">{entity.code ?? '—'}</span></p>
                  <p>Status: <Badge status={entity.status} /></p>
                  {!isSchool && <p>KYC: <Badge status={entity.kycVerified ? 'VERIFIED' : 'PENDING'} /></p>}
                  {!isSchool && <p>Rating: {entity.ratingAvg?.toFixed?.(1) ?? 0} ({entity.ratingCount ?? 0})</p>}
                </div>
              </Card>
            </aside>
          </form>
        )}
      </DataState>
    </div>
  );
}
