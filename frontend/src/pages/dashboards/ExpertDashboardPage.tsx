import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  IndianRupee,
  Star,
  Video,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { QuickActionPanel } from '../../components/layout/QuickActionPanel';
import { WorkspaceSettingsSection } from '../../components/layout/WorkspaceSharedSections';
import { ROLE_WORKSPACE_CONFIGS } from '../../config/dashboardNav';
import { consultationApi } from '../../services/consultationApi';
import { dashboardApi } from '../../services/dashboardApi';
import type { ConsultationBooking, ExpertProfile } from '../../types/consultation';
import type { ExpertDashboardData } from '../../types/dashboard';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import {
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
} from '../../components/ui/DashboardStates';

export const ExpertDashboardPage: React.FC = () => {
  const { section = 'overview' } = useParams<{ section?: string }>();
  const [dash, setDash] = useState<ExpertDashboardData | null>(null);
  const [profile, setProfile] = useState<ExpertProfile | null>(null);
  const [bookings, setBookings] = useState<ConsultationBooking[]>([]);
  const [summaryDrafts, setSummaryDrafts] = useState<Record<string, string>>({});
  const [feeInput, setFeeInput] = useState(499);
  const [headlineInput, setHeadlineInput] = useState('');
  const [slotDay, setSlotDay] = useState('Mon-Fri');
  const [slotTime, setSlotTime] = useState('10:00 - 13:00');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, p, list] = await Promise.all([
        dashboardApi.getExpert(),
        consultationApi.getMyExpertProfile().catch(() => null),
        consultationApi.listMyConsultations().catch(() => []),
      ]);
      setDash(d);
      if (p) {
        setProfile(p);
        setFeeInput(p.consultation_fee_inr);
        setHeadlineInput(p.headline);
      }
      setBookings(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load expert dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const config = ROLE_WORKSPACE_CONFIGS.expert;
  const currentNav = config.navItems.find((i) => i.slug === section) || config.navItems[0];

  const handleAction = async (
    bookingId: string,
    status: 'confirmed' | 'completed' | 'cancelled',
  ) => {
    try {
      const updated = await consultationApi.updateConsultationStatus(bookingId, {
        status,
        expert_summary: summaryDrafts[bookingId] || undefined,
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setStatusMsg(`Updated consultation status to "${updated.status}".`);
      void loadData();
    } catch {
      setStatusMsg('Failed to update appointment.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      const updated = await consultationApi.updateMyExpertProfile({
        headline: headlineInput,
        bio: profile.bio,
        specialty: profile.specialty,
        experience_years: profile.experience_years,
        languages: profile.languages,
        consultation_fee_inr: feeInput,
        availability_slots: profile.availability_slots,
      });
      setProfile(updated);
      setStatusMsg('Updated expert consultation profile.');
    } catch {
      setStatusMsg('Could not update profile.');
    }
  };

  const renderBookingCards = (list: ConsultationBooking[], emptyTitle: string) =>
    list.length === 0 ? (
      <DashboardEmptyState
        title={emptyTitle}
        description="Homeowner booking requests and confirmed consultations appear here."
      />
    ) : (
      <div className="space-y-4">
        {list.map((b) => (
          <div key={b.id} className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base font-bold text-forest-950">{b.topic}</h3>
                  <Badge tone={b.status === 'completed' ? 'solar' : 'forest'}>{b.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Client: <strong>{b.customer_name}</strong> • {b.scheduled_date} ({b.scheduled_slot})
                </p>
                {b.notes && <p className="mt-1 text-xs text-slate-500">Notes: {b.notes}</p>}
                {b.expert_summary && (
                  <p className="mt-1 text-xs font-medium text-forest-900">
                    Summary: {b.expert_summary}
                  </p>
                )}
              </div>
              <a
                href={b.meeting_link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-forest-50 px-3 py-1.5 text-xs font-semibold text-forest-900"
              >
                <Video className="h-3.5 w-3.5" /> Room Link
              </a>
            </div>
            {b.status === 'confirmed' && (
              <div className="mt-3">
                <input
                  type="text"
                  value={summaryDrafts[b.id] || ''}
                  onChange={(e) =>
                    setSummaryDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))
                  }
                  placeholder="Add expert recommendation summary before completing..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {b.status === 'requested' && (
                <>
                  <Button size="sm" onClick={() => handleAction(b.id, 'confirmed')}>
                    Confirm Slot
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleAction(b.id, 'cancelled')}
                  >
                    Decline
                  </Button>
                </>
              )}
              {b.status === 'confirmed' && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleAction(b.id, 'completed')}
                >
                  Mark Completed
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    );

  const renderSection = () => {
    if (loading) return <DashboardSkeleton />;
    if (error || !dash) {
      return <DashboardErrorState message={error || 'Unable to load expert data.'} onRetry={loadData} />;
    }

    const s = dash.summary;

    switch (section) {
      case 'expert-profile':
      case 'qualifications':
      case 'verification':
        return (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-forest-950">
                Expert Credentials &amp; Verification
              </h2>
              <Badge tone={profile?.is_verified ? 'solar' : 'amber'}>{s.verification_status}</Badge>
            </div>
            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Headline</label>
                <input
                  type="text"
                  value={headlineInput}
                  onChange={(e) => setHeadlineInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Consultation Fee (₹)
                  </label>
                  <input
                    type="number"
                    value={feeInput}
                    onChange={(e) => setFeeInput(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="rounded-xl bg-forest-50 p-3 text-xs">
                  <p className="font-bold text-forest-950">Specialty &amp; Experience</p>
                  <p className="mt-1 text-slate-600">
                    {profile?.specialty} • {profile?.experience_years} yrs •{' '}
                    {profile?.languages.join(', ')}
                  </p>
                </div>
              </div>
              <Button type="submit" size="sm">
                <Award className="h-4 w-4" /> Save Profile Changes
              </Button>
            </form>
          </Card>
        );

      case 'availability-calendar':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">Availability Calendar</h2>
            <div className="mt-4 space-y-2 text-xs">
              {(profile?.availability_slots || []).map((slot, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                  <span className="font-bold text-forest-950">{slot.day}</span>
                  <span>{slot.start_time} – {slot.end_time}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <input
                type="text"
                value={slotDay}
                onChange={(e) => setSlotDay(e.target.value)}
                placeholder="Days (e.g., Sun)"
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                type="text"
                value={slotTime}
                onChange={(e) => setSlotTime(e.target.value)}
                placeholder="10:00 - 13:00"
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <Button
                size="sm"
                onClick={async () => {
                  if (!profile) return;
                  const [start_time, end_time] = slotTime.split('-').map((x) => x.trim());
                  const nextSlots = [
                    ...profile.availability_slots,
                    { day: slotDay, start_time: start_time || '10:00', end_time: end_time || '13:00' },
                  ];
                  const upd = await consultationApi.updateMyExpertProfile({
                    headline: profile.headline,
                    bio: profile.bio,
                    specialty: profile.specialty,
                    experience_years: profile.experience_years,
                    languages: profile.languages,
                    consultation_fee_inr: profile.consultation_fee_inr,
                    availability_slots: nextSlots,
                  });
                  setProfile(upd);
                  setStatusMsg('Added new availability slot.');
                }}
              >
                Add Availability Slot
              </Button>
            </div>
          </Card>
        );

      case 'appointment-requests':
        return (
          <Card>
            <h2 className="mb-4 font-display text-lg font-bold text-forest-950">Appointment Requests</h2>
            {renderBookingCards(
              bookings.filter((b) => b.status === 'requested'),
              'No pending appointment requests',
            )}
          </Card>
        );

      case 'upcoming-consultations':
      case 'video-meetings':
      case 'customer-messages':
      case 'shared-documents':
        return (
          <Card>
            <h2 className="mb-4 font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
            {renderBookingCards(
              bookings.filter((b) => b.status === 'confirmed'),
              'No confirmed upcoming consultations',
            )}
          </Card>
        );

      case 'consultation-history':
        return (
          <Card>
            <h2 className="mb-4 font-display text-lg font-bold text-forest-950">Consultation History</h2>
            {renderBookingCards(
              bookings.filter((b) => b.status === 'completed' || b.status === 'cancelled'),
              'No completed consultations yet',
            )}
          </Card>
        );

      case 'earnings':
        return (
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">Consultation Earnings</h2>
              <Badge tone="solar">Total ₹{s.total_earnings_inr.toLocaleString('en-IN')}</Badge>
            </div>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dash.earnings_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="earnings_inr" fill="#0d3b2e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        );

      case 'reviews':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">
              Customer Reviews ({s.rating_avg.toFixed(1)} ★)
            </h2>
            {dash.reviews.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No client reviews submitted yet"
                  description="Homeowner ratings after completed video consultations will appear here."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {dash.reviews.map((r) => (
                  <div key={r.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-forest-950">{r.customer_name}</span>
                      <Badge tone="solar">{r.rating} ★</Badge>
                    </div>
                    <p className="mt-1 text-slate-600">{r.comment || r.topic}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );

      case 'settings':
        return <WorkspaceSettingsSection />;

      default:
        return (
          <div className="space-y-6">
            <QuickActionPanel actions={config.quickActions} />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Pending Requests"
                value={`${s.pending_requests}`}
                hint="Awaiting confirmation"
                icon={<CalendarClock className="h-5 w-5" />}
              />
              <StatCard
                label="Confirmed Sessions"
                value={`${s.confirmed_sessions}`}
                hint="Upcoming 1-on-1 calls"
                icon={<Video className="h-5 w-5" />}
              />
              <StatCard
                label="Completed"
                value={`${s.completed_sessions}`}
                hint={`Earnings ₹${s.total_earnings_inr.toLocaleString('en-IN')}`}
                icon={<ClipboardCheck className="h-5 w-5" />}
              />
              <StatCard
                label="Rating"
                value={`${s.rating_avg.toFixed(1)} ★`}
                hint={`${s.review_count} verified reviews`}
                icon={<Star className="h-5 w-5" />}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-8">
                <h2 className="mb-4 font-display text-lg font-bold text-forest-950">
                  Consultation Appointment Queue
                </h2>
                {renderBookingCards(bookings, 'No consultation appointments in your queue yet.')}
              </Card>

              <Card className="h-fit lg:col-span-4">
                <h2 className="font-display text-lg font-bold text-forest-950">Profile Settings</h2>
                <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Headline</label>
                    <input
                      type="text"
                      value={headlineInput}
                      onChange={(e) => setHeadlineInput(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Consultation Fee (₹)
                    </label>
                    <input
                      type="number"
                      value={feeInput}
                      onChange={(e) => setFeeInput(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <Button type="submit" size="sm" className="w-full">
                    <IndianRupee className="h-3.5 w-3.5" /> Save Profile Changes
                  </Button>
                </form>
              </Card>
            </div>
          </div>
        );
    }
  };

  return (
    <DashboardLayout
      role="expert"
      title="Solar Expert Console"
      subtitle="Manage 1-on-1 appointment requests, availability calendar, video links & earnings"
      sectionLabel={currentNav.label}
      badges={{ appointments: bookings.filter((b) => b.status === 'requested').length }}
    >
      {statusMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {statusMsg}
        </div>
      )}
      {renderSection()}
    </DashboardLayout>
  );
};
