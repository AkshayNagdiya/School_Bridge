import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { inr } from '../../lib/format';
import {
  Badge, Button, Card, ConfirmModal, DataState, ErrorNote, Field, Input, Modal, PageHeader, PromptModal, Select, Textarea,
} from '../../components/ui';
import { BulkImport } from '../../components/BulkImport';

export function VendorCatalog() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: ['vendor-catalog'], queryFn: () => api.get<any[]>('/vendor/catalog') });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<any>(null);
  const [sizeTarget, setSizeTarget] = useState<any>(null);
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
    await api.del(`/vendor/catalog/${id}`);
    qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
  }

  async function addSize(item: any, value: string) {
    const [label, price, stock] = value.split(':');
    if (!label?.trim()) throw new Error('Enter a label, price and stock, for example M:450:20');
    await api.post(`/vendor/catalog/${item.id}/sizes`, { label: label.trim(), pricePaise: Math.round(Number(price ?? 0) * 100), stock: Number(stock ?? 0) || 0 });
    qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
  }

  async function removeSize(item: any, sizeId: string) {
    await api.del(`/vendor/catalog/${item.id}/sizes/${sizeId}`);
    qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
  }

  return (
    <div>
      <PageHeader
        title="Catalog"
        subtitle="Products and services schools can buy from you."
        actions={
          <>
            <BulkImport
              templateName="catalog-template.csv"
              headers={['name', 'itemType', 'category', 'description', 'pricingUnit', 'sizes']}
              sample={[{ name: 'School uniform — boys', itemType: 'PRODUCT', category: 'Uniforms', description: 'Poly-cotton uniform shirt and trousers', pricingUnit: 'per piece', sizes: 'S:400:20|M:450:30|L:480:15' }]}
              description="Import catalog items from a CSV. Use | between size variants, and label:price:stock for each variant. itemType must be PRODUCT, SERVICE or COURSE."
              onImport={async (rows) => {
                const failed: Array<{ row: number; message: string }> = [];
                let success = 0;
                for (const [index, row] of rows.entries()) {
                  try {
                    const sizes = (row.sizes || '')
                      .split('|')
                      .map((value) => value.trim())
                      .filter(Boolean)
                      .map((value) => {
                        const [label, price, stock] = value.split(':');
                        return { label: (label ?? '').trim(), pricePaise: Math.round(Number(price ?? 0) * 100), stock: Number(stock ?? 0) || 0 };
                      });
                    await api.post('/vendor/catalog', {
                      name: row.name,
                      itemType: ['PRODUCT', 'SERVICE', 'COURSE'].includes(row.itemType) ? row.itemType : 'PRODUCT',
                      category: row.category,
                      description: row.description || undefined,
                      pricingUnit: row.pricingUnit || undefined,
                      sizes,
                    });
                    success += 1;
                  } catch (e) {
                    failed.push({ row: index + 2, message: e instanceof Error ? e.message : 'Could not create item' });
                  }
                }
                qc.invalidateQueries({ queryKey: ['vendor-catalog'] });
                return { success, failed };
              }}
            />
            <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add item</Button>
          </>
        }
      />
      <DataState loading={isLoading} error={error} isEmpty={!isLoading && (data?.data ?? []).length === 0} emptyText="No catalog items yet">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.data ?? []).map((it: any) => (
            <Card key={it.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-ink-400">{it.category}</p>
                  <h3 className="font-semibold text-ink-900">{it.name}</h3>
                </div>
                <Badge status={it.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </div>
              {it.description && <p className="mt-2 line-clamp-2 text-sm text-ink-500">{it.description}</p>}
              <div className="mt-3 flex flex-wrap gap-1">
                {(it.sizes ?? []).map((s: any) => (
                  <span key={s.id} className="group inline-flex items-center gap-1 rounded-md bg-ink-100 px-2 py-1 text-xs text-ink-600">
                    {s.label} · {inr(s.pricePaise)} · {s.stock}
                    <button onClick={() => removeSize(it, s.id)} className="text-ink-400 hover:text-clay-600" aria-label={`Remove size ${s.label}`}>×</button>
                  </span>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-3">
                <Button variant="ghost" onClick={() => toggle(it)}>{it.isActive ? 'Deactivate' : 'Activate'}</Button>
                <Button variant="ghost" onClick={() => setSizeTarget(it)}><Plus className="h-4 w-4" /> Size</Button>
                <Button variant="ghost" onClick={() => setRemoveTarget(it)} aria-label={`Remove ${it.name}`}><Trash2 className="h-4 w-4" /></Button>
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

      <PromptModal
        open={Boolean(sizeTarget)}
        onClose={() => setSizeTarget(null)}
        title="Add a size or variant"
        label="Label : price ₹ : stock"
        defaultValue="M:450:20"
        placeholder="M:450:20"
        confirmLabel="Add size"
        onConfirm={(value) => addSize(sizeTarget, value)}
      />

      <ConfirmModal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remove catalog item"
        confirmLabel="Remove item"
        danger
        onConfirm={() => remove(removeTarget.id)}
      >
        <p>Remove <span className="font-semibold text-ink-800">{removeTarget?.name}</span> from your catalog? Schools will no longer be able to order it.</p>
      </ConfirmModal>
    </div>
  );
}
