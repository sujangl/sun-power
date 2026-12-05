import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Settings, User as UserIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRole } from '../../types';
import { Badge } from '../ui/Primitives';

export const UserProfileMenu: React.FC<{
  activeRole: UserRole;
  settingsRoute: string;
}> = ({ activeRole, settingsRoute }) => {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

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

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:bg-forest-50"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFC857] text-xs font-bold text-[#0B0D11]">
          {user.full_name.charAt(0).toUpperCase()}
        </div>
        <div className="hidden min-w-0 sm:block">
          <p className="max-w-[110px] truncate text-xs font-bold text-forest-950">
            {user.full_name}
          </p>
          <p className="truncate text-[10px] text-slate-500">{activeRole.replace('_', ' ')}</p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full z-40 mt-2 w-64 rounded-2xl border border-forest-900/10 bg-white p-3 shadow-elevated"
          >
            <div className="border-b border-slate-100 pb-2.5">
              <p className="text-xs font-bold text-forest-950">{user.full_name}</p>
              <p className="truncate text-[11px] text-slate-500">{user.email}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {user.roles.map((r) => (
                  <Badge key={r} tone={r === activeRole ? 'solar' : 'slate'}>
                    {r.replace('_', ' ')}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="mt-2 space-y-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(settingsRoute);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 font-medium text-slate-700 transition hover:bg-forest-50"
              >
                <Settings className="h-3.5 w-3.5" /> Workspace Settings
              </button>
              {user.roles.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate('/workspaces');
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 font-medium text-slate-700 transition hover:bg-forest-50"
                >
                  <UserIcon className="h-3.5 w-3.5" /> All Workspaces
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  setOpen(false);
                  await logout();
                  navigate('/');
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 font-medium text-rose-600 transition hover:bg-rose-50"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
