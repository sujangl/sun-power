import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, LifeBuoy, Send, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { authApi } from '../../services/authApi';
import { dashboardApi } from '../../services/dashboardApi';
import type { UserRole } from '../../types';
import type { PlatformNotification, SupportTicket } from '../../types/dashboard';
import { Badge, Button, Card } from '../ui/Primitives';
import { DashboardEmptyState } from '../ui/DashboardStates';

export const WorkspaceNotificationsSection: React.FC<{
  notifications: PlatformNotification[];
  onRefresh: () => void;
  roleScope: UserRole;
}> = ({ notifications, onRefresh, roleScope }) => (
  <Card>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Bell className="h-5 w-5 text-forest-800" />
        <h2 className="font-display text-lg font-bold text-forest-950">Notifications</h2>
      </div>
      {notifications.some((n) => !n.is_read) && (
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await dashboardApi.markAllNotificationsRead(roleScope);
            onRefresh();
          }}
        >
          Mark All Read
        </Button>
      )}
    </div>
    {notifications.length === 0 ? (
      <div className="mt-4">
        <DashboardEmptyState
          title="No notifications yet"
          description="Operational updates, verification alerts, and bookings will appear here."
        />
      </div>
    ) : (
      <div className="mt-4 space-y-2.5">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
              n.is_read
                ? 'border-slate-200 bg-slate-50/70 text-slate-600'
                : 'border-forest-900/15 bg-forest-50 text-forest-950'
            }`}
          >
            <div>
              <p className="font-bold">{n.title}</p>
              <p className="mt-0.5 text-[11px]">{n.message}</p>
            </div>
            {!n.is_read && (
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await dashboardApi.markNotificationRead(n.id);
                  onRefresh();
                }}
              >
                Mark read
              </Button>
            )}
          </div>
        ))}
      </div>
    )}
  </Card>
);

export const WorkspaceSettingsSection: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || 'Bengaluru');
  const [stateName, setStateName] = useState(user?.state || 'Karnataka');
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPhone(user.phone || '');
      setCity(user.city);
      setStateName(user.state);
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.updateMe({ full_name: fullName, phone, city, state: stateName });
      await refreshUser();
      setStatus('Account settings saved.');
    } catch {
      setStatus('Could not save settings.');
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-forest-800" />
        <h2 className="font-display text-lg font-bold text-forest-950">Account &amp; Workspace Settings</h2>
      </div>
      <form onSubmit={handleSave} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Full Name</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Phone</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">City</label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">State</label>
          <input
            type="text"
            value={stateName}
            onChange={(e) => setStateName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button type="submit">Save Settings</Button>
          {status && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800">
              <CheckCircle2 className="h-4 w-4" /> {status}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
};

export const WorkspaceSupportSection: React.FC<{ roleScope: UserRole }> = ({ roleScope }) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const loadTickets = () => {
    dashboardApi.listSupportTickets().then(setTickets).catch(() => {});
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dashboardApi.createSupportTicket({ role_scope: roleScope, subject, message });
      setSubject('');
      setMessage('');
      setStatus('Support ticket logged.');
      loadTickets();
    } catch {
      setStatus('Could not submit ticket.');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <div className="flex items-center gap-2">
          <LifeBuoy className="h-5 w-5 text-forest-800" />
          <h2 className="font-display text-lg font-bold text-forest-950">Create Support Ticket</h2>
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Ticket subject"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Explain your issue or request..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <Button type="submit">
            <Send className="h-4 w-4" /> Submit Ticket
          </Button>
          {status && <p className="text-xs font-semibold text-forest-800">{status}</p>}
        </form>
      </Card>

      <Card>
        <h2 className="font-display text-lg font-bold text-forest-950">My Support Tickets</h2>
        {tickets.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No open support tickets yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-forest-950">{t.subject}</span>
                  <Badge tone={t.status === 'open' ? 'amber' : 'forest'}>{t.status}</Badge>
                </div>
                <p className="mt-1 text-slate-600">{t.message}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
