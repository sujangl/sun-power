import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, ClipboardCheck, Star, Video } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';

export const ExpertDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <DashboardLayout
      title="Solar Expert Console"
      subtitle="Manage 1-on-1 appointment requests, availability windows, and rooftop assessment reviews"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Appointments"
          value="Schedule"
          hint="Confirm or complete bookings"
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="Video Sessions"
          value="1-on-1"
          hint="Meeting links per booking"
          icon={<Video className="h-5 w-5" />}
        />
        <StatCard
          label="Roof Reviews"
          value="Queue"
          hint="Verify user 3D & roof specs"
          icon={<ClipboardCheck className="h-5 w-5" />}
        />
        <StatCard
          label="Expert Rating"
          value="4.9 ★"
          hint="Verified specialist profile"
          icon={<Star className="h-5 w-5" />}
        />
      </div>

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge tone="forest">Consultant Workspace</Badge>
            <h2 className="mt-2 font-display text-lg font-bold text-forest-950">
              1-on-1 Appointments &amp; Availability
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Full consultation queue, status transitions, and availability slot management connect
              here in the Expert Consultation milestone.
            </p>
          </div>
          <Button onClick={() => navigate('/experts')}>View Public Expert Directory</Button>
        </div>
      </Card>
    </DashboardLayout>
  );
};
