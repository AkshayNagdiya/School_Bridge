import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { inr } from '../../lib/format';
import {
  Badge, Button, Card, DataState, ErrorNote, Field, Input, Modal, PageHeader, Select, Table, Textarea,
} from '../../components/ui';

export function VendorCatalog() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-catalog'], queryFn: () => api.get<any[]>('/vendor/catalog') });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', itemType: 'PRODUCT', category: '', description: '', pricingUnit: '', sizes: '' });

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const sizes = form.sizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const [label, price, stock] = s.split(':');
          return { label: (label ?? '').trim(), pricePaise: Math.round(Number(price ?? 0) * 100), stock: Number(stock ?? 0) || 0 };
        });
      await api.post('/vendor/catalog', {
        name: form.name,
        itemType: form.itemType,
        category: form.category,
        description: form.description || undefined,
        pricingUnit: form.pricingUnit || undefined,
        sizes,
      });
      setOpen(false);
      setForm({ name: '', itemType: 'PRODUCT', category: '', description: '', pricingUnit: '', sizes: '' });
      qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create item');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(item: any) {
    await api.patch(`/vendor/catalog/${item.id}`, { isActive: !item.isActive });
    qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
  }

  async function remove(id: string) {
    if (!window.confirm('Remove this item from your catalog?')) return;
    await api.del(`/vendor/catalog/${id}`);
    qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
  }

  async function addSize(item: any) {
    const value = window.prompt('Size as label:price(₹):stock', 'M:450:20');
    if (!value) return;
    const [label, price, stock] = value.split(':');
    await api.post(`/vendor/catalog/${item.id}/sizes`, { label, pricePaise: Math.round(Number(price ?? 0) * 100), stock: Number(stock ?? 0) || 0 });
    qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
  }

  async function removeSize(item: any, sizeId: string) {
    await api.del(`/vendor/catalog/${item.id}/sizes/${sizeId}`);
    qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
  }

  return (
    <div>
      <PageHeader title="Catalog" subtitle="Products and services schools can buy from you." actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add item</Button>} />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No catalog items yet">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.data ?? []).map((it: any) => (
            <Card key={it.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">{it.category}</p>
                  <h3 className="font-semibold text-slate-900">{it.name}</h3>
                </div>
                <Badge status={it.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </div>
              {it.description && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{it.description}</p>}
              <div className="mt-3 flex flex-wrap gap-1">
                {(it.sizes ?? []).map((s: any) => (
                  <span key={s.id} className="group inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                    {s.label} · {inr(s.pricePaise)} · {s.stock}
                    <button onClick={() => removeSize(it, s.id)} className="text-slate-400 hover:text-rose-600">×</button>
                  </span>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <Button variant="ghost" onClick={() => toggle(it)}>{it.isActive ? 'Deactivate' : 'Activate'}</Button>
                <Button variant="ghost" onClick={() => addSize(it)}><Plus className="h-4 w-4" /> Size</Button>
                <Button variant="ghost" onClick={() => remove(it.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </Card>
          ))}
        </div>
      </DataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Add catalog item" wide footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button form="item-form" type="submit" loading={busy}>Create</Button></>}>
        <form id="item-form" onSubmit={create} className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name"><Input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
            <Field label="Item type">
              <Select value={form.itemType} onChange={(e) => setForm((f) => ({ ...f, itemType: e.target.value }))}>
                <option value="PRODUCT">Product</option>
                <option value="SERVICE">Service</option>
                <option value="COURSE">Course</option>
              </Select>
            </Field>
            <Field label="Category"><Input required value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} placeholder="Uniforms" /></Field>
            <Field label="Pricing unit"><Input value={form.pricingUnit} onChange={(e) => setForm((f) => ({ ...f, pricingUnit: e.target.value }))} placeholder="per piece" /></Field>
            <div className="sm:col-span-2"><Field label="Sizes / variants (label:price₹:stock, comma separated)" hint="Example: S:400:20, M:450:30"><Input value={form.sizes} onChange={(e) => setForm((f) => ({ ...f, sizes: e.target.value }))} /></Field></div>
          </div>
          <Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
        </form>
      </Modal>
    </div>
  );
}
