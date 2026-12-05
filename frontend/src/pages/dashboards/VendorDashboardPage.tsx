import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Store, Wrench } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';

export const VendorDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <DashboardLayout
      title="Solar Vendor Console"
      subtitle="Manage solar installation packages, customer quotations, and 13-stage project milestones"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Company Profile"
          value="Verified"
          hint="Listed in Vendor Marketplace"
          icon={<Store className="h-5 w-5" />}
        />
        <StatCard
          label="Quotations"
          value="Pipeline"
          hint="Submit & compare itemized quotes"
          icon={<FileText className="h-5 w-5" />}
        />
        <StatCard
          label="Installations"
          value="13 Stages"
          hint="Live milestone progress updates"
          icon={<Wrench className="h-5 w-5" />}
        />
      </div>

      <Card className="mt-6">
        <Badge tone="forest">Installer Workspace</Badge>
        <h2 className="mt-2 font-display text-lg font-bold text-forest-950">
          Quotations &amp; Installation Tracking
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Vendor catalog management and 13-stage installation stage updates will be enabled here.
        </p>
        <Button className="mt-4" onClick={() => navigate('/vendors')}>
          Open Vendor Marketplace
        </Button>
      </Card>
    </DashboardLayout>
  );
};
