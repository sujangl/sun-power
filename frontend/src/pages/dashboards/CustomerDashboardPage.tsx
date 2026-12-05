import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Calculator, CalendarClock, Zap } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import { solarApi } from '../../services/solarApi';
import { rooftopApi } from '../../services/rooftopApi';
import { consultationApi } from '../../services/consultationApi';
import { evApi } from '../../services/evApi';
import { ecosystemApi, type InstallationProject } from '../../services/ecosystemApi';

export const CustomerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [designCount, setDesignCount] = useState(0);
  const [calcCount, setCalcCount] = useState(0);
  const [consultCount, setConsultCount] = useState(0);
  const [evBookingCount, setEvBookingCount] = useState(0);
  const [installations, setInstallations] = useState<InstallationProject[]>([]);

  useEffect(() => {
    rooftopApi.listDesigns().then((d) => setDesignCount(d.length)).catch(() => {});
    solarApi.getHistory().then((h) => setCalcCount(h.length)).catch(() => {});
    consultationApi.listMyConsultations().then((c) => setConsultCount(c.length)).catch(() => {});
    evApi.listBookings('driver').then((b) => setEvBookingCount(b.length)).catch(() => {});
    ecosystemApi.listInstallations().then(setInstallations).catch(() => {});
  }, []);

  return (
    <DashboardLayout
      title={`Welcome, ${user?.full_name || 'Homeowner'}`}
      subtitle={`${user?.city || 'Bengaluru'}, ${user?.state || 'Karnataka'} • Homeowner & EV Driver Workspace`}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Saved 3D Designs"
          value={`${designCount}`}
          hint="Interactive panel studio"
          icon={<Box className="h-5 w-5" />}
        />
        <StatCard
          label="Saved ROI Reports"
          value={`${calcCount}`}
          hint="25-year projections"
          icon={<Calculator className="h-5 w-5" />}
        />
        <StatCard
          label="Expert Sessions"
          value={`${consultCount}`}
          hint="1-on-1 consultations"
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="EV Charging Bookings"
          value={`${evBookingCount}`}
          hint="Private charger slots"
          icon={<Zap className="h-5 w-5" />}
        />
      </div>

      {installations.length > 0 && (
        <Card className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-forest-950">
              Active Solar Installation Progress
            </h2>
            <Button size="sm" variant="outline" onClick={() => navigate('/installation-guide')}>
              View All 13 Stages
            </Button>
          </div>
          {installations.map((proj) => (
            <div key={proj.id} className="mt-3 rounded-xl bg-forest-50/50 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-forest-950">
                  {proj.title} ({proj.system_kw} kW)
                </span>
                <Badge tone="solar">Stage {proj.current_stage} / 13</Badge>
              </div>
              <p className="mt-1 text-xs font-semibold text-forest-800">{proj.stage_name}</p>
            </div>
          ))}
        </Card>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-forest-950">
              Solar Journey Quick Actions
            </h2>
            <Badge tone="forest">Homeowner</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Design your rooftop layout in 3D, run a 25-year ROI check, or schedule a 1-on-1 expert
            review.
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
            <h2 className="font-display text-lg font-bold text-forest-950">
              EV Charging &amp; Ecosystem
            </h2>
            <Badge tone="solar">Marketplace</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Find private EV chargers, request vendor quotes, check PM Surya Ghar subsidies, or join
            a neighbourhood collective.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button onClick={() => navigate('/ev-charging')}>Browse EV Chargers</Button>
            <Button variant="secondary" onClick={() => navigate('/ev-rescue')}>
              EV Rescue SOS
            </Button>
            <Button variant="outline" onClick={() => navigate('/vendors')}>
              Solar Vendors
            </Button>
            <Button variant="outline" onClick={() => navigate('/schemes')}>
              Subsidy Schemes
            </Button>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
};
