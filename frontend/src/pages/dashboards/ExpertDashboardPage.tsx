import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, ClipboardCheck, Star, Video } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import { consultationApi } from '../../services/consultationApi';
import type { ConsultationBooking, ExpertProfile } from '../../types/consultation';

export const ExpertDashboardPage: React.FC = () => {
  const [profile, setProfile] = useState<ExpertProfile | null>(null);
  const [bookings, setBookings] = useState<ConsultationBooking[]>([]);
  const [summaryDrafts, setSummaryDrafts] = useState<Record<string, string>>({});
  const [feeInput, setFeeInput] = useState(499);
  const [headlineInput, setHeadlineInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    consultationApi
      .getMyExpertProfile()
      .then((p) => {
        setProfile(p);
        setFeeInput(p.consultation_fee_inr);
        setHeadlineInput(p.headline);
      })
      .catch(() => {});

    consultationApi
      .listMyConsultations()
      .then(setBookings)
      .catch(() => {});
  }, []);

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

  const requestedCount = bookings.filter((b) => b.status === 'requested').length;
  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const completedCount = bookings.filter((b) => b.status === 'completed').length;

  return (
    <DashboardLayout
      title="Solar Expert Console"
      subtitle="Manage 1-on-1 appointment requests, meeting links, and consultation profile"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Pending Requests"
          value={`${requestedCount}`}
          hint="Awaiting confirmation"
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="Confirmed Sessions"
          value={`${confirmedCount}`}
          hint="Upcoming 1-on-1 calls"
          icon={<Video className="h-5 w-5" />}
        />
        <StatCard
          label="Completed"
          value={`${completedCount}`}
          hint="With summary notes"
          icon={<ClipboardCheck className="h-5 w-5" />}
        />
        <StatCard
          label="Rating"
          value={`${profile?.rating_avg.toFixed(1) ?? '4.9'} ★`}
          hint={`${profile?.review_count ?? 0} verified reviews`}
          icon={<Star className="h-5 w-5" />}
        />
      </div>

      {statusMsg && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {statusMsg}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <h2 className="font-display text-lg font-bold text-forest-950">
            Consultation Appointment Queue
          </h2>
          {bookings.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No consultation appointments in your queue yet.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {bookings.map((b) => (
                <div key={b.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-base font-bold text-forest-950">
                          {b.topic}
                        </h3>
                        <Badge tone={b.status === 'completed' ? 'solar' : 'forest'}>
                          {b.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Client: <strong>{b.customer_name}</strong> • {b.scheduled_date} (
                        {b.scheduled_slot})
                      </p>
                      {b.notes && <p className="mt-1 text-xs text-slate-500">Notes: {b.notes}</p>}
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
          )}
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
                min={0}
                value={feeInput}
                onChange={(e) => setFeeInput(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" className="w-full">
              Save Expert Settings
            </Button>
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
};
