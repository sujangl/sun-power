import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck } from 'lucide-react';
import { dashboardApi } from '../../services/dashboardApi';
import type { UserRole } from '../../types';
import type { PlatformNotification } from '../../types/dashboard';

export const NotificationCenter: React.FC<{ activeRole: UserRole }> = ({ activeRole }) => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<PlatformNotification[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    dashboardApi
      .listNotifications(activeRole)
      .then(setItems)
      .catch(() => setItems([]));
  }, [activeRole]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Open notifications"
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-forest-50 hover:text-forest-950"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FFC857] px-1 font-mono text-[10px] font-bold text-[#0B0D11]">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full z-40 mt-2 w-80 rounded-2xl border border-forest-900/10 bg-white p-3 shadow-elevated"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-display text-xs font-bold text-forest-950">
                Notifications ({unreadCount} unread)
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await dashboardApi.markAllNotificationsRead(activeRole);
                    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest-800 hover:underline"
                >
                  <CheckCheck className="h-3 w-3" /> Mark all read
                </button>
              )}
            </div>
            <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
              {items.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  You&apos;re all caught up in this workspace.
                </p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={async () => {
                      if (!n.is_read) {
                        await dashboardApi.markNotificationRead(n.id).catch(() => {});
                        setItems((prev) =>
                          prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)),
                        );
                      }
                      setOpen(false);
                      if (n.action_url) navigate(n.action_url);
                    }}
                    className={`w-full rounded-xl p-2.5 text-left text-xs transition-colors ${
                      n.is_read ? 'bg-slate-50 text-slate-600' : 'bg-forest-50 text-forest-950'
                    }`}
                  >
                    <p className="font-bold">{n.title}</p>
                    <p className="mt-0.5 text-[11px] opacity-85">{n.message}</p>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
