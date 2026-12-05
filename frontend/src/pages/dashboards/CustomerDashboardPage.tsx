import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Calculator, CalendarClock, Zap } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';

export const CustomerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <DashboardLayout
      title={`Welcome, ${user?.full_name || 'Homeowner'}`}
      subtitle={`${user?.city || 'Bengaluru'}, ${user?.state || 'Karnataka'} • Homeowner & EV Driver Workspace`}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="3D Roof Designs"
          value="Ready"
          hint="Launch interactive studio"
          icon={<Box className="h-5 w-5" />}
        />
        <StatCard
          label="ROI Calculator"
          value="25-Yr"
          hint="Subsidy & net metering"
          icon={<Calculator className="h-5 w-5" />}
        />
        <StatCard
          label="Consultations"
          value="1-on-1"
          hint="Book verified solar experts"
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="EV Charging"
          value="Nearby"
          hint="Find & pay private chargers"
          icon={<Zap className="h-5 w-5" />}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-forest-950">Solar Journey Quick Actions</h2>
            <Badge tone="forest">Homeowner</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Design your rooftop layout in 3D, run a 25-year ROI check, or schedule a 1-on-1 expert review.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button onClick={() => navigate('/3d-design')}>Open 3D Rooftop Studio</Button>
            <Button variant="outline" onClick={() => navigate('/calculator')}>
              Calculate Solar ROI
            </Button>
            <Button variant="secondary" onClick={() => navigate('/experts')}>
              Book Solar Expert
            </Button>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-forest-950">EV Driver &amp; Charging</h2>
            <Badge tone="solar">Marketplace</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Browse verified private EV chargers near you, reserve a charging slot, and scan QR codes on arrival.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button onClick={() => navigate('/ev-charging')}>Browse EV Chargers</Button>
            <Button variant="outline" onClick={() => navigate('/schemes')}>
              Check Subsidy Schemes
            </Button>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
};
