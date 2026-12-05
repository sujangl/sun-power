import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HelpCircle, Send, X } from 'lucide-react';
import type { UserRole } from '../../types';
import { dashboardApi } from '../../services/dashboardApi';
import { Button, Input } from '../ui/Primitives';

export const HelpAndSupport: React.FC<{ activeRole: UserRole }> = ({ activeRole }) => {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dashboardApi.createSupportTicket({
        role_scope: activeRole,
        subject,
        message,
      });
      setSubject('');
      setMessage('');
      setStatus('Support ticket submitted! Our operations team will respond shortly.');
    } catch {
      setStatus('Could not submit ticket right now.');
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Help and Support"
        onClick={() => {
          setOpen((o) => !o);
          setStatus(null);
        }}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-forest-50 hover:text-forest-950"
      >
        <HelpCircle className="h-4 w-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full z-40 mt-2 w-80 rounded-2xl border border-forest-900/10 bg-white p-4 shadow-elevated"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-display text-xs font-bold text-forest-950">
                Help &amp; Workspace Support
              </span>
              <button type="button" onClick={() => setOpen(false)} className="text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-600">
              Need help in your <strong>{activeRole.replace('_', ' ')}</strong> workspace? Submit a
              direct ticket below or call 1800-SOLAR-HELP.
            </p>
            <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
              <Input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                className="h-9 text-xs"
              />
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe how we can help..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <Button type="submit" size="sm" className="w-full">
                <Send className="h-3.5 w-3.5" /> Submit Support Request
              </Button>
            </form>
            {status && <p className="mt-2 text-[11px] font-semibold text-forest-800">{status}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
