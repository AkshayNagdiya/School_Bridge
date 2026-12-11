import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { NotificationItem } from '../lib/types';
import { fmtDateTime } from '../lib/format';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['notifications', 'bell'],
    queryFn: async () => api.get<NotificationItem[]>('/notifications?limit=8'),
    refetchInterval: 30000,
  });

  const items = data?.data ?? [];
  const unread = data?.meta?.unread ?? items.filter((i) => !i.isRead).length;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  async function openItem(item: NotificationItem) {
    if (!item.isRead) {
      await api.patch(`/notifications/${item.id}/read`);
      qc.invalidateQueries({ queryKey: ['notifications'] });
    }
    setOpen(false);
    if (item.link) navigate(item.link);
  }

  async function markAll() {
    await api.post('/notifications/read-all');
    qc.invalidateQueries({ queryKey: ['notifications'] });
  }

  return (
    <div ref={rootRef} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="relative rounded-xl p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink-800" aria-label="Notifications" aria-expanded={open} aria-controls="notification-panel">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-clay-500 px-1 text-[10px] font-semibold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div id="notification-panel" className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-lift">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <span className="text-sm font-semibold text-ink-800">Notifications</span>
            <button onClick={markAll} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
              <Check className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {isLoading && (
              <div className="space-y-3 px-4 py-4" aria-busy="true">
                <div className="skeleton h-3 w-2/3" />
                <div className="skeleton h-3 w-full" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            )}
            {error && (
              <div className="px-4 py-6 text-center">
                <p className="text-sm text-ink-500">Could not load notifications.</p>
                <button onClick={() => refetch()} className="mt-2 text-xs font-semibold text-brand-700 hover:underline">Try again</button>
              </div>
            )}
            {!isLoading && !error && items.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink-400">No notifications</p>}
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => openItem(item)}
                className={`block w-full border-b border-ink-50 px-4 py-3 text-left transition hover:bg-ink-50 ${item.isRead ? '' : 'bg-brand-50/40'}`}
              >
                <p className="text-sm font-medium text-ink-800">{item.title}</p>
                {item.body && <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{item.body}</p>}
                <p className="mt-1 text-[11px] text-ink-400">{fmtDateTime(item.createdAt)}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
