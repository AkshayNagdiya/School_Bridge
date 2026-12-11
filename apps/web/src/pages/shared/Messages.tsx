import { FormEvent, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus, Send } from 'lucide-react';
import { api } from '../../lib/api';
import { fmtDateTime, humanize } from '../../lib/format';
import { useAuth } from '../../store/auth';
import { Badge, Button, Card, DataState, ErrorNote, Field, Modal, PageHeader, Select, Textarea } from '../../components/ui';

export default function MessagesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isSchool = user?.role === 'SCHOOL_ADMIN';
  const isVendor = user?.role === 'VENDOR_OWNER' || user?.role === 'VENDOR_STAFF';
  const bottomRef = useRef<HTMLDivElement>(null);

  const threads = useQuery({ queryKey: ['threads'], queryFn: () => api.get<any[]>('/messages/threads') });
  const [active, setActive] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState('');
  const [firstBody, setFirstBody] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const partners = useQuery({
    queryKey: ['message-partners', isSchool ? 'school' : 'vendor'],
    queryFn: () => api.get<any[]>(isSchool ? '/school/vendors' : '/vendor/schools'),
    enabled: isSchool || isVendor,
  });

  const detail = useQuery({
    queryKey: ['thread', active],
    queryFn: () => api.get<any>(`/messages/threads/${active}`),
    enabled: Boolean(active),
  });

  const list = threads.data?.data ?? [];

  useEffect(() => {
    if (!active && list.length > 0) setActive(list[0].threadId);
  }, [active, list]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detail.data, active]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !active) return;
    const body = draft;
    setDraft('');
    try {
      setErr(null);
      await api.post(`/messages/threads/${active}`, { body });
      qc.invalidateQueries({ queryKey: ['thread', active] });
      qc.invalidateQueries({ queryKey: ['threads'] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not send message');
      setDraft(body);
    }
  }

  async function startThread(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const payload = isSchool ? { vendorId: target, body: firstBody } : { schoolId: target, body: firstBody };
      const res = await api.post<any>('/messages/threads', payload);
      setOpen(false);
      setTarget('');
      setFirstBody('');
      qc.invalidateQueries({ queryKey: ['threads'] });
      setActive(res.data.threadId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not start thread');
    }
  }

  const partnerOptions = (partners.data?.data ?? []).map((p: any) => ({
    id: isSchool ? p.vendorId : p.schoolId,
    label: isSchool ? p.vendor?.businessName : p.school?.name,
  }));

  return (
    <div>
      <PageHeader title="Messages" subtitle="Chat with linked schools and vendors." actions={<Button onClick={() => setOpen(true)}><MessageSquarePlus className="h-4 w-4" /> New message</Button>} />
      {err && !open && <div className="mb-4"><ErrorNote>{err}</ErrorNote></div>}
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="p-2">
          <DataState loading={threads.isLoading} error={threads.error} isEmpty={!threads.isLoading && list.length === 0} emptyText="No conversations yet">
            <div className="max-h-[70vh] space-y-1 overflow-y-auto">
              {list.map((t: any) => (
                <button key={t.threadId} onClick={() => setActive(t.threadId)} className={`w-full rounded-lg px-3 py-2 text-left ${active === t.threadId ? 'bg-brand-50' : 'hover:bg-ink-50'}`}>
                  <p className="truncate text-sm font-medium text-ink-800">{isSchool ? t.vendorName : t.schoolName}</p>
                  <p className="truncate text-xs text-ink-400">{t.lastMessage?.body ?? ''}</p>
                </button>
              ))}
            </div>
          </DataState>
        </Card>

        <Card className="flex min-h-[420px] flex-col p-0">
          {!active ? (
            <div className="flex flex-1 items-center justify-center text-sm text-ink-400">Select a conversation</div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
                <p className="font-medium text-ink-800">{isSchool ? detail.data?.data?.thread?.vendor?.businessName : detail.data?.data?.thread?.school?.name}</p>
                <Badge>Thread</Badge>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" style={{ maxHeight: '52vh' }}>
                {detail.isLoading && <p className="text-sm text-ink-400">Loading…</p>}
                {detail.error && <ErrorNote>{detail.error instanceof Error ? detail.error.message : 'Could not load this conversation'}</ErrorNote>}
                {!detail.isLoading && !detail.error && (detail.data?.data?.messages ?? []).length === 0 && (
                  <p className="py-10 text-center text-sm text-ink-400">No messages yet. Start the conversation.</p>
                )}
                {(detail.data?.data?.messages ?? []).map((m: any) => {
                  const mine = m.senderId === user?.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700'}`}>
                        <p className="whitespace-pre-line">{m.body}</p>
                        <p className={`mt-1 text-[10px] ${mine ? 'text-brand-100' : 'text-ink-400'}`}>{humanize(m.sender?.role ?? '')} · {fmtDateTime(m.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              <form onSubmit={send} className="flex items-end gap-2 border-t border-ink-100 p-3">
                <Textarea rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message…" className="flex-1" />
                <Button type="submit" disabled={!draft.trim()} aria-label="Send message"><Send className="h-4 w-4" /></Button>
              </form>
            </>
          )}
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="New conversation" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button form="new-msg" type="submit">Send</Button></>}>
        <form id="new-msg" onSubmit={startThread} className="space-y-3">
          {err && <ErrorNote>{err}</ErrorNote>}
          <Field label={isSchool ? 'Vendor' : 'School'}>
            <Select required value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Select…</option>
              {partnerOptions.map((o: any) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label="Message"><Textarea rows={4} required value={firstBody} onChange={(e) => setFirstBody(e.target.value)} /></Field>
        </form>
      </Modal>
    </div>
  );
}
