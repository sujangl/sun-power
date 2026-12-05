import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  PlugZap,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { evApi, FALLBACK_CHARGERS } from '../services/evApi';
import type { ChargerBooking, ConnectorType, EVCharger } from '../types/ev';

export const EVChargingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [chargers, setChargers] = useState<EVCharger[]>(FALLBACK_CHARGERS);
  const [myBookings, setMyBookings] = useState<ChargerBooking[]>([]);
  const [cityFilter, setCityFilter] = useState('');
  const [connectorFilter, setConnectorFilter] = useState('');
  const [minKwFilter, setMinKwFilter] = useState(0);

  const [selectedCharger, setSelectedCharger] = useState<EVCharger | null>(null);
  const [bookingDate, setBookingDate] = useState('2026-12-18');
  const [timeSlot, setTimeSlot] = useState('10:00 - 12:00');
  const [durationHours, setDurationHours] = useState(2);
  const [estimatedKwh, setEstimatedKwh] = useState(12);

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrInput, setQrInput] = useState('SC-EV-IND001');

  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newConnector, setNewConnector] = useState<ConnectorType>('Type 2');
  const [newPowerKw, setNewPowerKw] = useState(7.4);
  const [newPriceKwh, setNewPriceKwh] = useState(15);
  const [newLocality, setNewLocality] = useState('');
  const [newAddress, setNewAddress] = useState('');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    evApi
      .discoverChargers()
      .then((list) => {
        if (list.length > 0) setChargers(list);
      })
      .catch(() => {});
  }, []);

  const loadBookings = async () => {
    if (!user) return;
    try {
      const list = await evApi.listBookings('driver');
      setMyBookings(list);
    } catch {}
  };

  useEffect(() => {
    void loadBookings();
  }, [user]);

  const filteredChargers = useMemo(
    () =>
      chargers.filter((c) => {
        if (cityFilter && !c.city.toLowerCase().includes(cityFilter.toLowerCase())) return false;
        if (connectorFilter && c.connector_type !== connectorFilter) return false;
        if (minKwFilter > 0 && c.power_kw < minKwFilter) return false;
        return true;
      }),
    [chargers, cityFilter, connectorFilter, minKwFilter],
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    try {
      const map = L.map(mapContainerRef.current).setView([12.955, 77.632], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
      }).addTo(map);
      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
    } catch {
      // Safe fallback in headless tests
    }

    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch {
          // Safe cleanup in headless test DOM
        }
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  // Refresh markers when filtered chargers change
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    try {
      group.clearLayers();
      filteredChargers.forEach((ch) => {
        const marker = L.circleMarker([ch.latitude, ch.longitude], {
          radius: 9,
          color: '#0D3B2E',
          fillColor: ch.is_available ? '#A3E635' : '#94a3b8',
          fillOpacity: 0.9,
          weight: 2.5,
        });
        marker.bindPopup(`<strong>${ch.title}</strong><br/>${ch.connector_type} • ${ch.power_kw} kW`);
        marker.on('click', () => setSelectedCharger(ch));
        marker.addTo(group);
      });
    } catch {
      // Safe fallback when SVG renderer is unavailable (e.g. jsdom)
    }
  }, [filteredChargers]);

  const handleBookCharger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCharger) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    setSubmitting(true);
    try {
      const booking = await evApi.createBooking({
        charger_id: selectedCharger.id,
        booking_date: bookingDate,
        time_slot: timeSlot,
        duration_hours: durationHours,
        estimated_kwh: estimatedKwh,
      });
      setMyBookings((prev) => [booking, ...prev]);
      setSelectedCharger(null);
      setFeedback(`Reserved "${booking.charger_title}". Complete payment below to confirm.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to book charger.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayBooking = async (bookingId: string) => {
    try {
      const order = await evApi.createPaymentOrder(bookingId);
      const receipt = await evApi.verifyPayment({
        order_id: order.order_id,
        payment_id: order.sandbox_payment_id,
        signature: order.sandbox_signature,
      });
      setMyBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, payment_status: 'paid' } : b)),
      );
      setFeedback(`Payment verified! Receipt ${receipt.receipt_number} (₹${receipt.amount_inr}).`);
    } catch {
      setFeedback('Could not verify sandbox payment.');
    }
  };

  const handleQrLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const found = await evApi.lookupQr(qrInput);
      setQrModalOpen(false);
      setSelectedCharger(found);
    } catch {
      const localMatch = chargers.find(
        (c) => c.qr_token.toUpperCase() === qrInput.trim().toUpperCase(),
      );
      if (localMatch) {
        setQrModalOpen(false);
        setSelectedCharger(localMatch);
      } else {
        setFeedback(`No charger found for QR token "${qrInput}".`);
      }
    }
  };

  const handleCreateCharger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const created = await evApi.createCharger({
        title: newTitle,
        connector_type: newConnector,
        power_kw: newPowerKw,
        price_per_kwh_inr: newPriceKwh,
        price_per_hour_inr: 20,
        city: user.city || 'Bengaluru',
        locality: newLocality,
        full_address: newAddress,
        latitude: 12.965,
        longitude: 77.63,
        amenities: ['Solar Powered', 'Private Driveway'],
        availability_hours: '07:00 - 22:00',
      });
      setChargers((prev) => [created, ...prev]);
      setHostModalOpen(false);
      setNewTitle('');
      setNewLocality('');
      setNewAddress('');
      setFeedback(`Listed "${created.title}"! Manage bookings in your EV Host Dashboard.`);
    } catch {
      setFeedback('Could not create charger listing right now.');
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="solar">
              <Zap className="h-3.5 w-3.5" /> Peer-to-Peer EV Charging Network
            </Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold text-forest-950 sm:text-4xl">
              EV Charging Marketplace
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Find verified private solar EV chargers near you, reserve a slot, scan QR check-in
              codes, and pay securely. Exact street addresses remain private until host acceptance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => navigate('/ev-rescue')}>
              Stranded? EV Rescue
            </Button>
            <Button variant="outline" onClick={() => setQrModalOpen(true)}>
              <QrCode className="h-4 w-4" /> Scan / Enter QR
            </Button>
            <Button variant="secondary" onClick={() => setHostModalOpen(true)}>
              <Plus className="h-4 w-4" /> List My EV Charger
            </Button>
          </div>
        </div>

        {/* Filter Bar */}
        <Card className="mt-6 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                placeholder="Filter by city (e.g. Bengaluru)"
                className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={connectorFilter}
              onChange={(e) => setConnectorFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Connector Types</option>
              <option value="Type 2">Type 2</option>
              <option value="CCS2">CCS2 Fast DC</option>
              <option value="Bharat AC-001">Bharat AC-001</option>
              <option value="16A Socket">16A Socket</option>
            </select>
            <select
              value={minKwFilter}
              onChange={(e) => setMinKwFilter(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value={0}>Any Power Rating</option>
              <option value={7}>7+ kW AC Fast</option>
              <option value={20}>20+ kW High Power</option>
            </select>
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

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Chargers List */}
          <div className="space-y-4 lg:col-span-7">
            {filteredChargers.map((ch) => (
              <Card key={ch.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-forest-950">{ch.title}</h2>
                    <Badge tone="solar">{ch.connector_type}</Badge>
                    <Badge tone="forest">{ch.power_kw} kW</Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                    <MapPin className="h-3.5 w-3.5 text-forest-700" /> {ch.locality}, {ch.city} •
                    Host: {ch.host_name}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                    <Lock className="h-3 w-3" /> Exact street address hidden until booking accepted •
                    QR: {ch.qr_token}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {ch.amenities.map((a) => (
                      <Badge key={a} tone="slate">
                        {a}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <p className="font-display text-xl font-extrabold text-forest-950">
                    ₹{ch.price_per_kwh_inr}/kWh
                  </p>
                  <p className="text-xs text-slate-500">+ ₹{ch.price_per_hour_inr}/hr</p>
                  <Button
                    className="mt-3 w-full sm:w-auto"
                    disabled={!ch.is_available}
                    onClick={() => setSelectedCharger(ch)}
                  >
                    {ch.is_available ? 'Book & Pay' : 'Unavailable'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Interactive Map */}
          <div className="lg:col-span-5">
            <Card className="sticky top-20 p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-forest-950">
                  <PlugZap className="h-4 w-4 text-forest-700" /> Nearby Chargers Map
                </span>
                <span className="text-slate-500">{filteredChargers.length} listed</span>
              </div>
              <div ref={mapContainerRef} className="h-96 w-full rounded-xl bg-forest-50" />
            </Card>
          </div>
        </div>

        {/* Driver Bookings */}
        {user && (
          <Card className="mt-10">
            <h2 className="font-display text-xl font-bold text-forest-950">Your EV Charging Bookings</h2>
            {myBookings.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                No charger reservations yet. Select any charger above to reserve a slot.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {myBookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-forest-950">
                          {b.charger_title}
                        </span>
                        <Badge tone={b.status === 'completed' ? 'solar' : 'forest'}>
                          {b.status}
                        </Badge>
                        <Badge tone={b.payment_status === 'paid' ? 'solar' : 'amber'}>
                          {b.payment_status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {b.booking_date} ({b.time_slot}) • {b.estimated_kwh} kWh est. • Total ₹
                        {b.gross_amount_inr}
                      </p>
                      {b.revealed_address && (
                        <p className="mt-1 text-xs font-semibold text-forest-800">
                          Unlocked Address: {b.revealed_address}
                        </p>
                      )}
                    </div>

                    <div className="flex gap-2">
                      {b.payment_status === 'unpaid' && b.status !== 'cancelled' && (
                        <Button size="sm" variant="secondary" onClick={() => handlePayBooking(b.id)}>
                          <CreditCard className="h-3.5 w-3.5" /> Pay ₹{b.gross_amount_inr}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Booking Modal */}
      {selectedCharger && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-950/50 p-4">
          <Card className="w-full max-w-lg">
            <div className="flex items-start justify-between">
              <div>
                <Badge tone="solar">{selectedCharger.connector_type}</Badge>
                <h2 className="mt-2 font-display text-xl font-bold text-forest-950">
                  Reserve {selectedCharger.title}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedCharger.locality} • ₹{selectedCharger.price_per_kwh_inr}/kWh
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCharger(null)}
                className="rounded-lg p-1 text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBookCharger} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Time Slot</label>
                  <input
                    type="text"
                    required
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Duration (hrs)</label>
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Est. Energy (kWh)</label>
                  <input
                    type="number"
                    min={1}
                    max={150}
                    value={estimatedKwh}
                    onChange={(e) => setEstimatedKwh(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-forest-50 p-3.5 text-xs">
                <div className="flex justify-between font-bold text-forest-950">
                  <span>Estimated Total</span>
                  <span>
                    ₹
                    {(
                      estimatedKwh * selectedCharger.price_per_kwh_inr +
                      durationHours * selectedCharger.price_per_hour_inr
                    ).toFixed(2)}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1 text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5 text-forest-700" /> Verified via HMAC-SHA256
                  sandbox checkout after booking.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setSelectedCharger(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {user ? 'Reserve Charging Slot' : 'Sign in to Book'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* QR Lookup Modal */}
      {qrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-950/50 p-4">
          <Card className="w-full max-w-md">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">Charger QR Check-In</h2>
              <button type="button" onClick={() => setQrModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleQrLookup} className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Enter Charger QR Token (try SC-EV-IND001)
              </label>
              <input
                type="text"
                required
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <Button type="submit" className="w-full">
                Lookup Charger
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* List New Charger Modal */}
      {hostModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-forest-950/50 p-4">
          <Card className="w-full max-w-lg">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">
                List Your Private EV Charger
              </h2>
              <button type="button" onClick={() => setHostModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateCharger} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Charger title (e.g. Jayanagar Solar EV Point)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newConnector}
                  onChange={(e) => setNewConnector(e.target.value as ConnectorType)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Type 2">Type 2</option>
                  <option value="CCS2">CCS2</option>
                  <option value="Bharat AC-001">Bharat AC-001</option>
                  <option value="16A Socket">16A Socket</option>
                </select>
                <input
                  type="number"
                  step={0.1}
                  value={newPowerKw}
                  onChange={(e) => setNewPowerKw(Number(e.target.value))}
                  placeholder="kW"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newPriceKwh}
                  onChange={(e) => setNewPriceKwh(Number(e.target.value))}
                  placeholder="₹/kWh"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                required
                value={newLocality}
                onChange={(e) => setNewLocality(e.target.value)}
                placeholder="Public locality (e.g. Jayanagar 4th Block)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Exact street address (shared only after booking accepted)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <Button type="submit" className="w-full">
                {user ? 'Publish Charger Listing' : 'Sign in to List Charger'}
              </Button>
            </form>
          </Card>
        </div>
      )}

      <Footer />
    </div>
  );
};
