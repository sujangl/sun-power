import React from 'react';
import { ShieldCheck, Users, CheckSquare } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Card, StatCard } from '../../components/ui/Primitives';

export const AdminDashboardPage: React.FC = () => (
  <DashboardLayout
    title="Platform Governance Console"
    subtitle="Verify vendors, solar experts, and EV charger listings; monitor payments and audit logs"
  >
    <div className="grid gap-4 sm:grid-cols-3">
      <StatCard
        label="Verification Queue"
        value="Active"
        hint="Vendors, Experts & Chargers"
        icon={<CheckSquare className="h-5 w-5" />}
      />
      <StatCard
        label="Role Accounts"
        value="5 Roles"
        hint="RBAC enforced server-side"
        icon={<Users className="h-5 w-5" />}
      />
      <StatCard
        label="Security"
        value="JWT + RBAC"
        hint="Refresh token rotation active"
        icon={<ShieldCheck className="h-5 w-5" />}
      />
    </div>

    <Card className="mt-6">
      <Badge tone="forest">Admin Only</Badge>
      <h2 className="mt-2 font-display text-lg font-bold text-forest-950">
        Governance &amp; Trust Controls
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Admin verification workflows, scheme publishing, and audit log tables connect across
        upcoming modules.
      </p>
    </Card>
  </DashboardLayout>
);
