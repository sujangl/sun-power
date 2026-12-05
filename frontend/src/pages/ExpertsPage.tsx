import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarClock,
  CheckCircle2,
  Languages,
  MapPin,
  Search,
  Star,
  Video,
  X,
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, Input } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { consultationApi, FALLBACK_EXPERTS } from '../services/consultationApi';
import type { ConsultationBooking, ExpertProfile } from '../types/consultation';

const STATUS_TONE: Record<ConsultationBooking['status'], 'amber' | 'forest' | 'solar' | 'rose'> = {
  requested: 'amber',
  confirmed: 'forest',
  completed: 'solar',
  cancelled: 'rose',
};

export const ExpertsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [experts, setExperts] = useState<ExpertProfile[]>(FALLBACK_EXPERTS);
  const [bookings, setBookings] = useState<ConsultationBooking[]>([]);
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [selectedExpert, setSelectedExpert] = useState<ExpertProfile | null>(null);

  const [scheduledDate, setScheduledDate] = useState('2026-12-18');
  const [scheduledSlot, setScheduledSlot] = useState('10:30 - 11:15');
  const [topic, setTopic] = useState('Rooftop 3D Design & Net-Metering Review');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    consultationApi
      .listExperts()
      .then((data) => {
        if (data.length > 0) setExperts(data);
      })
      .catch(() => {
        // Keep fallback demo list when backend offline
      });
  }, []);

  const loadBookings = async () => {
    if (!user) return;
    try {
      const list = await consultationApi.listMyConsultations();
      setBookings(list);
    } catch {
      // Ignore when offline
    }
  };

  useEffect(() => {
    void loadBookings();
  }, [user]);

  const filteredExperts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const c = cityFilter.trim().toLowerCase();
    return experts.filter((e) => {
      const matchesQ =
        !q ||
        e.full_name.toLowerCase().includes(q) ||
        e.specialty.toLowerCase().includes(q) ||
        e.headline.toLowerCase().includes(q);
      const matchesCity = !c || e.city.toLowerCase().includes(c);
      return matchesQ && matchesCity;
    });
  }, [experts, search, cityFilter]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExpert) return;
    if (!user) {
      navigate('/auth');
      return;
    }

    setSubmitting(true);
    try {
      const created = await consultationApi.bookConsultation({
        expert_id: selectedExpert.id,
        scheduled_date: scheduledDate,
        scheduled_slot: scheduledSlot,
        topic,
        notes: notes || undefined,
      });
      setBookings((prev) => [created, ...prev]);
      setSelectedExpert(null);
      setNotes('');
      setFeedback(
        `Appointment booked with ${created.expert_name} for ${created.scheduled_date} (${created.scheduled_slot}).`,
      );
    } catch {
      setFeedback('Could not submit booking. Ensure backend is running and you are signed in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReview = async (bookingId: string) => {
    try {
      const updated = await consultationApi.reviewConsultation(bookingId, {
        rating: reviewRating,
        review_comment: reviewComment || undefined,
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setReviewingId(null);
      setReviewComment('');
      const refreshed = await consultationApi.listExperts();
      if (refreshed.length > 0) setExperts(refreshed);
    } catch {
      setFeedback('Unable to submit review right now.');
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="solar">
              <CalendarClock className="h-3.5 w-3.5" /> Verified Solar Advisory
            </Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold text-forest-950 sm:text-4xl">
              One-on-One Solar Expert Consultation
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Book private 1-on-1 video sessions with certified solar engineers for shadow audits,
              DISCOM net-metering guidance, and vendor quotation verification.
            </p>
          </div>
        </div>

        {/* Filters */}
        <Card className="mt-6 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by expert name, specialty, hybrid sizing, quotation audit..."
                className="pl-10"
              />
            </div>
            <Input
              type="text"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              placeholder="Filter by city (e.g. Bengaluru)"
            />
          </div>
        </Card>

        {feedback && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-forest-900/15 bg-forest-50 px-4 py-3 text-sm font-medium text-forest-950">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
            </span>
            <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Experts Grid */}
        <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredExperts.map((expert, idx) => (
            <motion.div
              key={expert.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: Math.min(idx * 0.04, 0.2) }}
            >
            <Card className="flex h-full flex-col justify-between hover:-translate-y-0.5 hover:border-[#FFC857]/35">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-forest-950">
                      {expert.full_name}
                    </h2>
                    <p className="text-xs font-semibold text-forest-700">{expert.specialty}</p>
                  </div>
                  <Badge tone="solar">
                    <Star className="h-3 w-3 fill-current" /> {expert.rating_avg.toFixed(1)} (
                    {expert.review_count})
                  </Badge>
                </div>

                <p className="mt-2 text-xs font-medium text-slate-700">{expert.headline}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{expert.bio}</p>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-forest-700" /> {expert.city},{' '}
                    {expert.state} • {expert.experience_years} yrs exp
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Languages className="h-3.5 w-3.5 text-forest-700" />{' '}
                    {expert.languages.join(', ')}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {expert.availability_slots.map((slot, i) => (
                    <Badge key={i} tone="slate">
                      {slot.day}: {slot.start_time}-{slot.end_time}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <p className="text-[11px] uppercase text-slate-400">Session Fee</p>
                  <p className="tabular-metric font-mono text-lg font-bold text-forest-950">
                    ₹{expert.consultation_fee_inr}
                  </p>
                </div>
                <Button onClick={() => setSelectedExpert(expert)}>Book 1-on-1</Button>
              </div>
            </Card>
            </motion.div>
          ))}
        </div>

        {/* User's Consultations */}
        {user && (
          <Card className="mt-10">
            <h2 className="font-display text-xl font-bold text-forest-950">
              Your Scheduled Consultations
            </h2>
            {bookings.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                No appointments booked yet. Choose a verified solar expert above to schedule your
                1-on-1 review.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border border-slate-200 bg-forest-50/30 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-forest-950">
                            {b.topic}
                          </span>
                          <Badge tone={STATUS_TONE[b.status]}>{b.status}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          With <strong>{b.expert_name}</strong> ({b.expert_specialty}) •{' '}
                          {b.scheduled_date} at {b.scheduled_slot}
                        </p>
                        {b.expert_summary && (
                          <p className="mt-2 rounded-lg bg-white p-2.5 text-xs text-slate-700">
                            <strong>Expert Notes:</strong> {b.expert_summary}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {b.status !== 'cancelled' && (
                          <a
                            href={b.meeting_link}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
                          >
                            <Video className="h-3.5 w-3.5" /> Join Video Room
                          </a>
                        )}
                        {b.status === 'requested' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              const updated = await consultationApi.updateConsultationStatus(b.id, {
                                status: 'cancelled',
                              });
                              setBookings((prev) =>
                                prev.map((item) => (item.id === b.id ? updated : item)),
                              );
                            }}
                          >
                            Cancel
                          </Button>
                        )}
                        {b.status === 'completed' && b.rating === null && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setReviewingId(b.id)}
                          >
                            Rate Session
                          </Button>
                        )}
                        {b.rating !== null && (
                          <Badge tone="solar">Rated {b.rating}/5 ★</Badge>
                        )}
                      </div>
                    </div>

                    {reviewingId === b.id && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                        <select
                          value={reviewRating}
                          onChange={(e) => setReviewRating(Number(e.target.value))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        >
                          {[5, 4, 3, 2, 1].map((r) => (
                            <option key={r} value={r}>
                              {r} Stars
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="Share quick feedback..."
                          className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                        />
                        <Button size="sm" onClick={() => handleSubmitReview(b.id)}>
                          Submit Review
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Booking Modal */}
      <AnimatePresence>
      {selectedExpert && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-lg shadow-elevated">
            <div className="flex items-start justify-between">
              <div>
                <Badge tone="solar">1-on-1 Video Consultation</Badge>
                <h2 className="mt-2 font-display text-xl font-bold text-forest-950">
                  Book {selectedExpert.full_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedExpert.specialty} • ₹{selectedExpert.consultation_fee_inr}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExpert(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close booking dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBook} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Time Slot</label>
                  <select
                    value={scheduledSlot}
                    onChange={(e) => setScheduledSlot(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="10:30 - 11:15">10:30 - 11:15</option>
                    <option value="11:30 - 12:15">11:30 - 12:15</option>
                    <option value="15:00 - 15:45">15:00 - 15:45</option>
                    <option value="17:00 - 17:45">17:00 - 17:45</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Consultation Topic
                </label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Roof / Bill Notes (optional)
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share terrace dimensions, monthly bill, or shading concerns..."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedExpert(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting
                    ? 'Booking...'
                    : user
                      ? 'Confirm Appointment'
                      : 'Sign in to Book'}
                </Button>
              </div>
            </form>
          </Card>
        </motion.div>
      )}
      </AnimatePresence>

      <Footer />
    </div>
  );
};
