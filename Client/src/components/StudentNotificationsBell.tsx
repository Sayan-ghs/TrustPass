import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, X } from '@phosphor-icons/react';
import toast from 'react-hot-toast';
import { api, USE_MOCK } from '../lib/api';
import { connectSocket } from '../lib/socket';
import type { AppNotification, StudentAccessRequest } from '../types';

export const StudentNotificationsBell: React.FC<{ onEventApproved?: () => void }> = ({
  onEventApproved,
}) => {
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState<StudentAccessRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);

  const loadAll = useCallback(async () => {
    if (USE_MOCK) return;
    try {
      const [reqRes, notifRes] = await Promise.all([
        api.getMyAccessRequests(),
        api.getMyNotifications(),
      ]);
      if (reqRes.success && reqRes.data) {
        setRequests(reqRes.data.requests || []);
      }
      if (notifRes.success && notifRes.data) {
        const list = notifRes.data.notifications || [];
        setNotifications(list);
        // Show unread event approval congratulation toast once and mark read
        const unreadApprovals = list.filter((n) => !n.read && n.type === 'event_approved');
        for (const n of unreadApprovals) {
          toast.success(n.message, { duration: 5000 });
          void api.markNotificationRead(n.id).catch(() => {});
        }
      }
    } catch {
      // ignore transient errors
    }
  }, []);

  useEffect(() => {
    void loadAll();
    if (USE_MOCK) return;
    const socket = connectSocket();
    if (!socket) return;

    socket.on('access:requested', (payload: { documentType?: string; eventName?: string }) => {
      toast(`Access requested for ${payload.documentType || 'document'} (${payload.eventName || 'event'})`);
      void loadAll();
    });

    socket.on('notification:new', (payload: { id?: string; message?: string }) => {
      if (payload?.message) {
        toast.success(payload.message, { duration: 5000 });
      }
      if (payload?.id) {
        void api.markNotificationRead(payload.id).catch(() => {});
      }
      onEventApproved?.();
      void loadAll();
    });

    return () => {
      socket.disconnect();
    };
  }, [loadAll, onEventApproved]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const handleRespond = async (id: string, grant: boolean) => {
    setRespondingId(id);
    try {
      const res = await api.respondAccessRequest(id, grant);
      if (res.success) {
        setRequests((prev) => prev.filter((r) => r.id !== id));
        toast.success(grant ? 'Document access granted' : 'Document access denied');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not respond');
    } finally {
      setRespondingId(null);
    }
  };

  const unreadCount = requests.length + notifications.filter((n) => !n.read).length;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications and access requests"
        className="relative w-9 h-9 rounded-full backdrop-blur-xl bg-white/75 border border-slate-900/12 flex items-center justify-center text-slate-800 hover:bg-white shadow-sm cursor-pointer"
      >
        <Bell size={16} weight={unreadCount > 0 ? 'fill' : 'regular'} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white font-mono text-[10px] font-bold flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-2xl bg-white border border-slate-200 text-slate-900 shadow-2xl p-3 z-50 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-xs font-semibold">Requests &amp; Alerts</span>
            <span className="font-mono text-[10px] text-slate-500">{unreadCount} pending</span>
          </div>

          {requests.length === 0 && notifications.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center">No pending requests or alerts.</p>
          )}

          {requests.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-amber-700 font-semibold">
                Document Access Requests
              </p>
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl bg-amber-50/70 border border-amber-200 p-2.5 space-y-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {req.documentType.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {req.organizerName} · {req.eventName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={respondingId === req.id}
                      onClick={() => void handleRespond(req.id, true)}
                      className="flex-1 h-7 rounded-full bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                    >
                      <Check size={12} weight="bold" /> Grant
                    </button>
                    <button
                      type="button"
                      disabled={respondingId === req.id}
                      onClick={() => void handleRespond(req.id, false)}
                      className="flex-1 h-7 rounded-full bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                    >
                      <X size={12} weight="bold" /> Deny
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {notifications.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-700 font-semibold">
                Notifications
              </p>
              {notifications.slice(0, 6).map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl p-2 text-xs border ${
                    n.read ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium'
                  }`}
                >
                  {n.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
