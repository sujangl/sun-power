import React from 'react';
import { useNavigate } from 'react-router-dom';
import { IndianRupee, PlugZap, QrCode, CalendarCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';

export const EVHostDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <DashboardLayout
      title="EV Charger Host Dashboard"
      subtitle="Manage listed private EV chargers, incoming charging bookings, and net host earnings"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Listed Chargers"
          value="Active"
          hint="Ready in Milestone 5"
          icon={<PlugZap className="h-5 w-5" />}
        />
        <StatCard
          label="Booking Queue"
          value="Live"
          hint="Accept / start / complete"
          icon={<CalendarCheck className="h-5 w-5" />}
        />
        <StatCard
          label="QR Check-In"
          value="Enabled"
          hint="Printable host QR codes"
          icon={<QrCode className="h-5 w-5" />}
        />
        <StatCard
          label="Earnings Ledger"
          value="₹0.00"
          hint="Payout tracking & requests"
          icon={<IndianRupee className="h-5 w-5" />}
        />
      </div>

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge tone="solar">EV Host Workspace</Badge>
            <h2 className="mt-2 font-display text-lg font-bold text-forest-950">
              Charger Listings, Bookings &amp; Earnings
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Full host charger creation, QR code generator, booking lifecycle controls, and payout
              ledger connect here in the EV Marketplace &amp; Host milestone.
            </p>
          </div>
          <Button onClick={() => navigate('/ev-charging')}>Open EV Marketplace</Button>
        </div>
      </Card>
    </DashboardLayout>
  );
};
