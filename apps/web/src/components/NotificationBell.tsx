import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import type { NotificationItem } from '../lib/types';
import { fmtDateTime } from '../lib/format';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['notifications', 'bell'],
    queryFn: async () => api.get<NotificationItem[]>('/notifications?limit=8'),
    refetchInterval: 30000,
  });

  const items = data?.data ?? [];
  const unread = data?.meta?.unread ?? items.filter((i) => !i.isRead).length;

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
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-sm font-semibold text-slate-800">Notifications</span>
            <button onClick={markAll} className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline">
              <Check className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-400">No notifications</p>}
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => openItem(item)}
                className={`block w-full border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${item.isRead ? '' : 'bg-brand-50/40'}`}
              >
                <p className="text-sm font-medium text-slate-800">{item.title}</p>
                {item.body && <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{item.body}</p>}
                <p className="mt-1 text-[11px] text-slate-400">{fmtDateTime(item.createdAt)}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
