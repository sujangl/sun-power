import React, { useEffect, useState } from 'react';
import { CalendarClock, PlugZap, ShieldCheck, Store, Users } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Card, StatCard } from '../../components/ui/Primitives';
import { ecosystemApi } from '../../services/ecosystemApi';

export const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<{
    total_users: number;
    verified_experts: number;
    verified_vendors: number;
    ev_chargers: number;
    ev_bookings: number;
    consultations: number;
  } | null>(null);

  useEffect(() => {
    ecosystemApi.getAdminOverview().then(setStats).catch(() => {});
  }, []);

  return (
    <DashboardLayout
      title="Platform Governance Console"
      subtitle="Live platform overview across users, solar experts, EPC vendors, and the EV charging marketplace"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Registered Users"
          value={`${stats?.total_users ?? '—'}`}
          hint="Multi-role RBAC accounts"
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Verified Experts"
          value={`${stats?.verified_experts ?? '—'}`}
          hint={`${stats?.consultations ?? 0} total consultations`}
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="Verified Vendors"
          value={`${stats?.verified_vendors ?? '—'}`}
          hint="MNRE-empanelled installers"
          icon={<Store className="h-5 w-5" />}
        />
        <StatCard
          label="Listed EV Chargers"
          value={`${stats?.ev_chargers ?? '—'}`}
          hint={`${stats?.ev_bookings ?? 0} marketplace bookings`}
          icon={<PlugZap className="h-5 w-5" />}
        />
        <StatCard
          label="Security & Auth"
          value="JWT + RBAC"
          hint="Rotating refresh tokens active"
          icon={<ShieldCheck className="h-5 w-5" />}
        />
      </div>

      <Card className="mt-6">
        <Badge tone="forest">Admin Only</Badge>
        <h2 className="mt-2 font-display text-lg font-bold text-forest-950">
          Governance &amp; Trust Architecture
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Server-side RBAC restricts administrative telemetry to verified `admin` accounts, masks
          private EV charger street addresses until booking confirmation, and enforces HMAC-SHA256
          payment signature verification.
        </p>
      </Card>
    </DashboardLayout>
  );
};
