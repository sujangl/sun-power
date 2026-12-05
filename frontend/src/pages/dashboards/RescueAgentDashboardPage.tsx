import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  IndianRupee,
  LocateFixed,
  Navigation,
  Power,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import { rescueApi } from '../../services/rescueApi';
import { estimateDriveMinutes, haversineKm } from '../../utils/location';
import type { RescueAgentEarnings, RescueAgentProfile, RescueRequest } from '../../types/rescue';

type AgentTab = 'overview' | 'requests' | 'active' | 'earnings' | 'profile';

const STATUS_ACTIONS: Array<{
  next: 'on_the_way' | 'arrived' | 'diagnosing' | 'in_progress' | 'waiting_parts' | 'completed';
  label: string;
}> = [
  { next: 'on_the_way', label: '2. On The Way' },
  { next: 'arrived', label: '3. Arrived At Location' },
  { next: 'diagnosing', label: '4. Diagnosis In Progress' },
  { next: 'in_progress', label: '5. Service In Progress' },
  { next: 'waiting_parts', label: '6. Waiting For Parts' },
  { next: 'completed', label: '7. Mark Completed' },
];

export const RescueAgentDashboardPage: React.FC = () => {
  const [tab, setTab] = useState<AgentTab>('overview');
  const [profile, setProfile] = useState<RescueAgentProfile | null>(null);
  const [nearbyRequests, setNearbyRequests] = useState<RescueRequest[]>([]);
  const [myJobs, setMyJobs] = useState<RescueRequest[]>([]);
  const [earnings, setEarnings] = useState<RescueAgentEarnings | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Registration form (if user hasn't registered agent profile yet)
  const [headline, setHeadline] = useState('Certified Mobile EV Technician');
  const [experienceYears, setExperienceYears] = useState(4);
  const [serviceCity, setServiceCity] = useState('Bengaluru');
  const [serviceRadius, setServiceRadius] = useState(15);
  const [workingHours, setWorkingHours] = useState('07:00 - 23:00');
  const [docType, setDocType] = useState<'gov_id' | 'certification' | 'workshop_license'>('gov_id');
  const [docNumber, setDocNumber] = useState('');

  // Active job actions: quote, invoice, chat
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteLabel, setQuoteLabel] = useState('Replacement Auxiliary Relay');
  const [quoteAmount, setQuoteAmount] = useState('250');
  const [workSummary, setWorkSummary] = useState('');
  const [beforePhotos, setBeforePhotos] = useState<string[]>([]);
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);
  const [chatText, setChatText] = useState('');
  const [messages, setMessages] = useState<
    Array<{ id: string; sender_role: string; message_text: string }>
  >([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const activeMapContainerRef = useRef<HTMLDivElement | null>(null);
  const activeMapRef = useRef<L.Map | null>(null);
  const agentMarkerRef = useRef<L.CircleMarker | null>(null);
  const agentRouteRef = useRef<L.Polyline | null>(null);
  const [lastGpsPingAt, setLastGpsPingAt] = useState<string | null>(null);

  // Payouts
  const [payoutAmount, setPayoutAmount] = useState('200');
  const [payoutUpi, setPayoutUpi] = useState('agent@okicici');

  const activeJob = useMemo(
    () =>
      myJobs.find((j) =>
        ['assigned', 'on_the_way', 'arrived', 'diagnosing', 'in_progress', 'waiting_parts'].includes(
          j.status,
        ),
      ) ?? null,
    [myJobs],
  );

  const loadAgentWorkspace = async () => {
    try {
      const prof = await rescueApi.getMyAgentProfile();
      setProfile(prof);
      const [jobs, earn] = await Promise.all([
        rescueApi.listMyRequests(),
        rescueApi.getAgentEarnings(),
      ]);
      setMyJobs(jobs);
      setEarnings(earn);
      if (prof.verification_status === 'approved' && prof.is_online) {
        const offers = await rescueApi.listNearbyRequestsForAgent();
        setNearbyRequests(offers);
      } else {
        setNearbyRequests([]);
      }
    } catch {
      setProfile(null);
    }
  };

  useEffect(() => {
    void loadAgentWorkspace();
  }, []);

  // Poll incoming requests while online & load active job chat
  useEffect(() => {
    if (!profile?.is_online) return;
    const interval = window.setInterval(() => {
      void rescueApi.listNearbyRequestsForAgent().then(setNearbyRequests).catch(() => {});
    }, 8000);
    return () => window.clearInterval(interval);
  }, [profile?.is_online]);

  useEffect(() => {
    if (!activeJob) return;
    rescueApi.listMessages(activeJob.id).then(setMessages).catch(() => {});
  }, [activeJob?.id]);

  // 1-second tick for acceptance countdown timers
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Active job customer location Leaflet map
  useEffect(() => {
    if (tab !== 'active' || !activeJob || !activeMapContainerRef.current) return;
    if (activeMapRef.current) {
      try {
        activeMapRef.current.remove();
      } catch {}
      activeMapRef.current = null;
    }
    try {
      const map = L.map(activeMapContainerRef.current).setView(
        [activeJob.latitude, activeJob.longitude],
        14,
      );
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(map);
      L.circleMarker([activeJob.latitude, activeJob.longitude], {
        radius: 9,
        color: '#0D3B2E',
        fillColor: '#A3E635',
        fillOpacity: 0.95,
        weight: 3,
      })
        .bindPopup(`Customer: ${activeJob.address}`)
        .addTo(map);
      activeMapRef.current = map;
    } catch {}

    return () => {
      if (activeMapRef.current) {
        try {
          activeMapRef.current.remove();
        } catch {}
        activeMapRef.current = null;
        agentMarkerRef.current = null;
        agentRouteRef.current = null;
      }
    };
  }, [tab, activeJob?.id]);

  // Keep technician live GPS pin & route line synced on map
  useEffect(() => {
    if (!activeMapRef.current || !activeJob || !profile?.current_lat || !profile?.current_lng) {
      return;
    }
    try {
      const agPos: L.LatLngExpression = [profile.current_lat, profile.current_lng];
      if (!agentMarkerRef.current) {
        agentMarkerRef.current = L.circleMarker(agPos, {
          radius: 8,
          color: '#1d4ed8',
          fillColor: '#60a5fa',
          fillOpacity: 0.95,
          weight: 3,
        })
          .bindPopup('Your Live Rescue Unit GPS')
          .addTo(activeMapRef.current);
      } else {
        agentMarkerRef.current.setLatLng(agPos);
      }
      const routePts: L.LatLngExpression[] = [agPos, [activeJob.latitude, activeJob.longitude]];
      if (!agentRouteRef.current) {
        agentRouteRef.current = L.polyline(routePts, {
          color: '#FFC857',
          weight: 3,
          dashArray: '6 6',
        }).addTo(activeMapRef.current);
      } else {
        agentRouteRef.current.setLatLngs(routePts);
      }
    } catch {}
  }, [profile?.current_lat, profile?.current_lng, activeJob?.id]);

  // Share real device GPS while on an active job
  useEffect(() => {
    if (!activeJob || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(5));
        const nextLng = Number(pos.coords.longitude.toFixed(5));
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                current_lat: nextLat,
                current_lng: nextLng,
                location_updated_at: new Date().toISOString(),
              }
            : prev,
        );
        setLastGpsPingAt(new Date().toLocaleTimeString());
        void rescueApi
          .updateLiveLocation({
            latitude: nextLat,
            longitude: nextLng,
            active_request_id: activeJob.id,
          })
          .catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeJob?.id]);

  const handleToggleOnline = async () => {
    if (!profile) return;
    const nextOnline = !profile.is_online;
    try {
      let lat = profile.current_lat ?? 12.976;
      let lng = profile.current_lng ?? 77.638;
      if (navigator.geolocation) {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              lat = Number(pos.coords.latitude.toFixed(5));
              lng = Number(pos.coords.longitude.toFixed(5));
              resolve();
            },
            () => resolve(),
            { timeout: 3000 },
          );
        });
      }
      const res = await rescueApi.toggleAvailability({
        is_online: nextOnline,
        current_lat: lat,
        current_lng: lng,
      });
      setProfile((prev) => (prev ? { ...prev, is_online: res.is_online } : prev));
      setFeedback(res.is_online ? 'You are now ONLINE for nearby SOS dispatch.' : 'You are now OFFLINE.');
      void loadAgentWorkspace();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to switch availability.');
    }
  };

  const handleRegisterAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await rescueApi.registerAgent({
        headline,
        experience_years: experienceYears,
        supported_vehicles: ['Electric Scooter', 'Electric Bike', 'Electric Car'],
        specializations: ['battery-assistance', 'tyre-assistance', 'starting-problem', 'electrical-diagnosis'],
        supported_brands: ['Ather', 'Ola', 'Tata Nexon EV'],
        service_city: serviceCity,
        service_radius_km: serviceRadius,
        working_hours: workingHours,
        current_lat: 12.976,
        current_lng: 77.638,
      });
      setFeedback('Agent profile submitted! Upload KYC documents below for Admin verification.');
      void loadAgentWorkspace();
    } catch {
      setFeedback('Registration failed.');
    }
  };

  const handleSubmitDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await rescueApi.submitAgentDocument({
        doc_type: docType,
        doc_number: docNumber,
        file_url: `/api/v1/rescue/media/doc-${docType}.pdf`,
      });
      setDocNumber('');
      setFeedback('Verification document submitted for Admin review.');
      void loadAgentWorkspace();
    } catch {
      setFeedback('Document upload failed.');
    }
  };

  const handleUploadProof = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'before' | 'after',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await rescueApi.uploadMedia(file);
      if (kind === 'before') setBeforePhotos((p) => [...p, uploaded.url]);
      else setAfterPhotos((p) => [...p, uploaded.url]);
    } catch {
      setFeedback('Photo upload failed.');
    }
  };

  const completedJobsCount = myJobs.filter((j) =>
    ['completed', 'confirmed', 'paid'].includes(j.status),
  ).length;

  return (
    <DashboardLayout
      title="EV Rescue Technician Console"
      subtitle="Accept nearby roadside SOS requests, navigate with live GPS, submit quotes/invoices, and track earnings"
    >
      {/* Top Tab Bar + Online Toggle */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-forest-900/10">
          {(
            [
              ['overview', 'Overview'],
              ['requests', `Requests (${nearbyRequests.length})`],
              ['active', activeJob ? 'Active Job • Live' : 'Active Job'],
              ['earnings', 'Earnings'],
              ['profile', 'Profile & KYC'],
            ] as Array<[AgentTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === key
                  ? 'bg-forest-900 text-white'
                  : 'text-slate-600 hover:bg-forest-50 hover:text-forest-950'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {profile && (
          <Button
            variant={profile.is_online ? 'secondary' : 'outline'}
            onClick={handleToggleOnline}
          >
            <Power className="h-4 w-4" />
            {profile.is_online ? 'Online • Receiving SOS' : 'Offline • Go Online'}
          </Button>
        )}
      </div>

      {feedback && (
        <div className="mb-5 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
        </div>
      )}

      {profile && profile.verification_status !== 'approved' && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">
              Verification Status: {profile.verification_status.toUpperCase()}
            </p>
            <p className="mt-1">
              Technicians cannot go online or accept customer jobs until an administrator verifies
              submitted identity and qualification documents.
            </p>
          </div>
        </div>
      )}

      {/* Unregistered Agent Prompt */}
      {!profile && (
        <Card>
          <h2 className="font-display text-xl font-bold text-forest-950">
            Register as an EV Rescue Service Agent
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Create your technician profile, select supported EV categories, and submit verification
            documents.
          </p>
          <form onSubmit={handleRegisterAgent} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Professional Headline"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
            />
            <input
              type="number"
              min={0}
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
              placeholder="Years experience"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={serviceCity}
              onChange={(e) => setServiceCity(e.target.value)}
              placeholder="Service City"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={2}
              max={60}
              value={serviceRadius}
              onChange={(e) => setServiceRadius(Number(e.target.value))}
              placeholder="Service Radius (km)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={workingHours}
              onChange={(e) => setWorkingHours(e.target.value)}
              placeholder="Working Hours"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <Button type="submit" className="sm:col-span-2">
              Submit Technician Registration
            </Button>
          </form>
        </Card>
      )}

      {/* A. OVERVIEW */}
      {profile && tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Availability"
              value={profile.is_online ? 'Online' : 'Offline'}
              hint={`Verification: ${profile.verification_status}`}
              icon={<Power className="h-5 w-5" />}
            />
            <StatCard
              label="Pending Requests"
              value={`${nearbyRequests.length}`}
              hint={`Within ${profile.service_radius_km} km`}
              icon={<ClipboardList className="h-5 w-5" />}
            />
            <StatCard
              label="Completed Jobs"
              value={`${completedJobsCount}`}
              hint={`Lifetime total: ${profile.total_jobs}`}
              icon={<Wrench className="h-5 w-5" />}
            />
            <StatCard
              label="Net Earnings"
              value={`₹${(earnings?.net_agent_earnings_inr ?? 0).toLocaleString('en-IN')}`}
              hint={`Rating ${profile.rating_avg.toFixed(1)} ★ (${profile.review_count})`}
              icon={<IndianRupee className="h-5 w-5" />}
            />
          </div>

          {activeJob && (
            <Card className="border-solar-500/40 bg-solar-100/40">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Badge tone="solar">Active Rescue Assigned</Badge>
                  <h3 className="mt-2 font-display text-lg font-bold text-forest-950">
                    {activeJob.vehicle_brand} {activeJob.vehicle_model} • {activeJob.category_slug}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {activeJob.address} • Status: {activeJob.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={
                      profile.current_lat && profile.current_lng
                        ? `https://www.google.com/maps/dir/?api=1&origin=${profile.current_lat},${profile.current_lng}&destination=${activeJob.latitude},${activeJob.longitude}&travelmode=driving`
                        : `https://www.google.com/maps/dir/?api=1&destination=${activeJob.latitude},${activeJob.longitude}&travelmode=driving`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-forest-900/20 bg-white px-3 py-2 text-xs font-semibold text-forest-900 hover:bg-forest-50"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Navigate on Google Maps
                  </a>
                  <Button onClick={() => setTab('active')}>Open Active Job Workspace →</Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* B. INCOMING REQUESTS */}
      {profile && tab === 'requests' && (
        <div className="space-y-4">
          {nearbyRequests.length === 0 ? (
            <Card>
              <p className="text-sm text-slate-600">
                {profile.is_online
                  ? 'No nearby pending SOS requests right now. New requests appear automatically.'
                  : 'Go Online to receive nearby EV Rescue dispatch alerts.'}
              </p>
            </Card>
          ) : (
            nearbyRequests.map((req) => {
              const remainingSec = Math.max(
                0,
                Math.floor((new Date(req.expires_at).getTime() - nowMs) / 1000),
              );
              const mins = Math.floor(remainingSec / 60);
              const secs = String(remainingSec % 60).padStart(2, '0');
              return (
              <Card key={req.id}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="solar">{req.category_slug}</Badge>
                      <Badge tone="forest">{req.vehicle_type}</Badge>
                      {req.offer_distance_km !== undefined && (
                        <Badge tone="slate">{req.offer_distance_km} km away</Badge>
                      )}
                      <Badge tone="amber">
                        <Clock className="h-3 w-3" /> {mins}:{secs}
                      </Badge>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-forest-950">
                      {req.vehicle_brand} {req.vehicle_model}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{req.description}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Approx area: {req.landmark || 'Nearby locality'} • Est. Fee ₹
                      {req.estimated_fee_inr}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={async () => {
                        try {
                          await rescueApi.acceptRequest(req.id);
                          setFeedback('Job assigned to you! Exact customer location unlocked.');
                          await loadAgentWorkspace();
                          setTab('active');
                        } catch (err) {
                          setFeedback(
                            err instanceof Error ? err.message : 'Unable to accept request.',
                          );
                        }
                      }}
                    >
                      Accept Job
                    </Button>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        await rescueApi.rejectRequest(req.id);
                        setNearbyRequests((prev) => prev.filter((item) => item.id !== req.id));
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              </Card>
              );
            })
          )}
        </div>
      )}

      {/* C. ACTIVE JOB */}
      {profile && tab === 'active' && (
        <div>
          {!activeJob ? (
            <Card>
              <p className="text-sm text-slate-600">
                You have no active assigned assistance job right now. Check the Requests tab.
              </p>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Badge tone="solar">{activeJob.status.replace(/_/g, ' ')}</Badge>
                      <h2 className="mt-2 font-display text-xl font-bold text-forest-950">
                        {activeJob.vehicle_brand} {activeJob.vehicle_model} ({activeJob.vehicle_type})
                      </h2>
                      <p className="mt-1 text-xs text-slate-600">
                        Customer: <strong>{activeJob.customer_name}</strong> • Exact Location:{' '}
                        <strong>{activeJob.address}</strong>
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{activeJob.description}</p>
                    </div>
                    <a
                      href={
                        profile.current_lat && profile.current_lng
                          ? `https://www.google.com/maps/dir/?api=1&origin=${profile.current_lat},${profile.current_lng}&destination=${activeJob.latitude},${activeJob.longitude}&travelmode=driving`
                          : `https://www.google.com/maps/dir/?api=1&destination=${activeJob.latitude},${activeJob.longitude}&travelmode=driving`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-forest-900 px-3 py-2 text-xs font-semibold text-white hover:bg-forest-800"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Navigate on Google Maps
                    </a>
                  </div>

                  <div
                    ref={activeMapContainerRef}
                    className="mt-4 h-48 w-full rounded-xl bg-forest-50"
                  />
                  {profile.current_lat && profile.current_lng && (() => {
                    const liveDist = haversineKm(
                      profile.current_lat,
                      profile.current_lng,
                      activeJob.latitude,
                      activeJob.longitude,
                    );
                    return (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-forest-50 px-3 py-2 text-[11px] text-slate-600">
                        <span className="font-mono tabular-metric">
                          Your Live GPS: {profile.current_lat}, {profile.current_lng}
                          {lastGpsPingAt ? ` • Broadcast ${lastGpsPingAt}` : ''}
                        </span>
                        <span className="font-mono font-bold tabular-metric text-forest-950">
                          {liveDist} km (~{estimateDriveMinutes(liveDist)} min) to customer
                        </span>
                      </div>
                    );
                  })()}

                  {/* Status Stepper */}
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <p className="text-xs font-bold uppercase text-slate-400">
                      Update Service Progress
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {STATUS_ACTIONS.map((sa) => (
                        <Button
                          key={sa.next}
                          size="sm"
                          variant={activeJob.status === sa.next ? 'secondary' : 'outline'}
                          onClick={async () => {
                            await rescueApi.updateJobStatus(activeJob.id, { status: sa.next });
                            void loadAgentWorkspace();
                          }}
                        >
                          {sa.label}
                        </Button>
                      ))}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await rescueApi.updateLiveLocation({
                            latitude: profile.current_lat ?? 12.976,
                            longitude: profile.current_lng ?? 77.638,
                            active_request_id: activeJob.id,
                          });
                          setFeedback('Live GPS ping sent to customer.');
                        }}
                      >
                        <LocateFixed className="h-3.5 w-3.5" /> Ping GPS
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* Diagnosis Quote Builder */}
                <Card>
                  <h3 className="font-display text-base font-bold text-forest-950">
                    Submit Diagnosis &amp; Additional Parts/Labour Quote
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Extra charges require customer approval before appearing on the final invoice.
                  </p>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                    <input
                      type="text"
                      value={quoteNotes}
                      onChange={(e) => setQuoteNotes(e.target.value)}
                      placeholder="Diagnosis summary..."
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-3"
                    />
                    <input
                      type="text"
                      value={quoteLabel}
                      onChange={(e) => setQuoteLabel(e.target.value)}
                      placeholder="Part/service label"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
                    />
                    <input
                      type="number"
                      value={quoteAmount}
                      onChange={(e) => setQuoteAmount(e.target.value)}
                      placeholder="₹ Amount"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <Button
                    size="sm"
                    className="mt-3"
                    onClick={async () => {
                      await rescueApi.submitQuote({
                        request_id: activeJob.id,
                        diagnosis_notes: quoteNotes || 'Roadside diagnostic finding',
                        line_items: [
                          {
                            label: quoteLabel,
                            item_type: 'parts',
                            amount_inr: Number(quoteAmount),
                          },
                        ],
                      });
                      setFeedback('Quote sent to customer for approval.');
                      void loadAgentWorkspace();
                    }}
                  >
                    Send Quote for Customer Approval
                  </Button>
                </Card>

                {/* Final Invoice & Proof */}
                <Card>
                  <h3 className="font-display text-base font-bold text-forest-950">
                    Complete Job &amp; Submit Final Invoice
                  </h3>
                  <textarea
                    rows={2}
                    value={workSummary}
                    onChange={(e) => setWorkSummary(e.target.value)}
                    placeholder="Work performed & verification notes..."
                    className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <div className="mt-3 flex flex-wrap gap-3 text-xs">
                    <label className="cursor-pointer rounded-lg bg-forest-50 px-3 py-1.5 font-semibold text-forest-900">
                      Before Photo ({beforePhotos.length})
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadProof(e, 'before')}
                        className="hidden"
                      />
                    </label>
                    <label className="cursor-pointer rounded-lg bg-forest-50 px-3 py-1.5 font-semibold text-forest-900">
                      After Photo ({afterPhotos.length})
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadProof(e, 'after')}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <Button
                    variant="secondary"
                    className="mt-4"
                    onClick={async () => {
                      await rescueApi.submitInvoice({
                        request_id: activeJob.id,
                        work_summary: workSummary || 'Completed EV roadside service.',
                        before_photos: beforePhotos,
                        after_photos: afterPhotos,
                        payment_method: 'online',
                      });
                      setFeedback('Final invoice submitted & job marked completed!');
                      void loadAgentWorkspace();
                    }}
                  >
                    Submit Invoice &amp; Mark Completed
                  </Button>
                </Card>
              </div>

              {/* Masked In-App Chat */}
              <Card className="h-fit lg:col-span-5">
                <h3 className="font-display text-base font-bold text-forest-950">
                  Customer Chat (Phone Protected)
                </h3>
                <div className="mt-3 max-h-60 space-y-2 overflow-y-auto text-xs">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg px-3 py-2 ${
                        m.sender_role === 'agent'
                          ? 'bg-forest-900 text-white'
                          : 'bg-forest-50 text-forest-950'
                      }`}
                    >
                      <strong className="capitalize">{m.sender_role}: </strong>
                      {m.message_text}
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Message customer..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (!chatText.trim()) return;
                      const msg = await rescueApi.sendMessage(activeJob.id, chatText);
                      setMessages((p) => [...p, msg]);
                      setChatText('');
                    }}
                  >
                    Send
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* D. EARNINGS */}
      {profile && tab === 'earnings' && earnings && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <StatCard
                label="Gross Service Revenue"
                value={`₹${earnings.gross_service_revenue_inr}`}
                hint={`Parts: ₹${earnings.parts_revenue_inr}`}
              />
              <StatCard
                label="Platform Commission"
                value={`₹${earnings.platform_commission_inr}`}
                hint="Transparent deduction"
              />
              <StatCard
                label="Net Agent Earnings"
                value={`₹${earnings.net_agent_earnings_inr}`}
                hint={`${earnings.completed_payments_count} paid jobs`}
              />
              <StatCard
                label="Withdrawable Balance"
                value={`₹${earnings.withdrawable_balance_inr}`}
                hint={`Pending payouts: ₹${earnings.pending_payouts_inr}`}
              />
            </div>

            <Card>
              <h3 className="font-display text-base font-bold text-forest-950">
                Invoice &amp; Commission Ledger
              </h3>
              <div className="mt-3 divide-y divide-slate-100 text-xs">
                {earnings.transactions.map((t) => (
                  <div key={t.id} className="flex justify-between py-2.5">
                    <span>
                      <strong>{t.receipt_number}</strong> • Gross ₹{t.gross_total_inr} (Fee ₹
                      {t.platform_commission_inr})
                    </span>
                    <span className="font-bold text-forest-900">
                      Net ₹{t.agent_net_inr} ({t.payment_status})
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="h-fit lg:col-span-5">
            <h3 className="font-display text-base font-bold text-forest-950">Request Payout</h3>
            <div className="mt-3 space-y-3">
              <input
                type="number"
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={payoutUpi}
                onChange={(e) => setPayoutUpi(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <Button
                className="w-full"
                disabled={earnings.withdrawable_balance_inr < 50}
                onClick={async () => {
                  await rescueApi.requestAgentPayout({
                    amount_inr: Number(payoutAmount),
                    upi_or_bank: payoutUpi,
                  });
                  setFeedback('Payout request submitted.');
                  void loadAgentWorkspace();
                }}
              >
                Withdraw Earnings
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* E. PROFILE & KYC */}
      {profile && tab === 'profile' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">
                Technician Profile
              </h2>
              <Badge tone={profile.verification_status === 'approved' ? 'solar' : 'amber'}>
                <ShieldCheck className="h-3 w-3" /> {profile.verification_status}
              </Badge>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-semibold">{profile.full_name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">City &amp; Radius</dt>
                <dd className="font-semibold">
                  {profile.service_city} ({profile.service_radius_km} km)
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Working Hours</dt>
                <dd className="font-semibold">{profile.working_hours}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Rating</dt>
                <dd className="flex items-center gap-1 font-semibold">
                  <Star className="h-3.5 w-3.5 text-solar-600" /> {profile.rating_avg.toFixed(1)} (
                  {profile.review_count})
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">
              Identity &amp; Qualification Documents
            </h2>
            <form onSubmit={handleSubmitDocument} className="mt-4 space-y-3">
              <select
                value={docType}
                onChange={(e) =>
                  setDocType(e.target.value as 'gov_id' | 'certification' | 'workshop_license')
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="gov_id">Government ID / Driving License</option>
                <option value="certification">EV High-Voltage Safety Certificate</option>
                <option value="workshop_license">Partner Workshop License</option>
              </select>
              <input
                type="text"
                required
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder="Document / Certificate Number"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <Button type="submit" className="w-full">
                <FileCheck2 className="h-4 w-4" /> Submit Document for Review
              </Button>
            </form>

            <div className="mt-4 space-y-2 text-xs">
              {profile.documents.map((d) => (
                <div key={d.id} className="flex justify-between rounded-lg bg-forest-50 p-2.5">
                  <span>
                    {d.doc_type} ({d.doc_number})
                  </span>
                  <Badge tone={d.status === 'approved' ? 'solar' : 'amber'}>{d.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex justify-around border-t border-forest-900/10 bg-white py-2 shadow-lg lg:hidden">
        {(
          [
            ['overview', 'Home', <UserCheck key="o" className="h-4 w-4" />],
            ['requests', 'SOS', <ClipboardList key="r" className="h-4 w-4" />],
            ['active', 'Job', <Wrench key="a" className="h-4 w-4" />],
            ['earnings', 'Pay', <IndianRupee key="e" className="h-4 w-4" />],
          ] as Array<[AgentTab, string, React.ReactNode]>
        ).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
              tab === key ? 'text-forest-900' : 'text-slate-400'
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </nav>
    </DashboardLayout>
  );
};
