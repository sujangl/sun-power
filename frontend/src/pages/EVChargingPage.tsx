import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Copy,
  CreditCard,
  Gauge,
  IndianRupee,
  Landmark,
  LocateFixed,
  Lock,
  MapPin,
  Navigation,
  PlugZap,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Footer } from '../components/layout/Footer';
import { Badge, Button, Card, Input, Select, StatCard } from '../components/ui/Primitives';
import { useAuth } from '../contexts/AuthContext';
import { evApi, FALLBACK_CHARGERS } from '../services/evApi';
import { buildHostPaymentAccount } from '../utils/evPaymentAccount';
import type {
  ChargerBooking,
  ConnectorType,
  EVCharger,
  PaymentOrder,
  PaymentReceipt,
} from '../types/ev';

function buildGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  originCoords?: { lat: number; lng: number } | null,
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destLat},${destLng}`,
    travelmode: 'driving',
  });
  if (originCoords) {
    params.set('origin', `${originCoords.lat},${originCoords.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export const EVChargingPage: React.FC = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const qrVideoRef = useRef<HTMLVideoElement | null>(null);
  const qrStreamRef = useRef<MediaStream | null>(null);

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
  const [qrMatchedCharger, setQrMatchedCharger] = useState<EVCharger | null>(null);
  const [qrEnergyKwh, setQrEnergyKwh] = useState(12);
  const [qrHours, setQrHours] = useState(2);
  const [qrCameraActive, setQrCameraActive] = useState(false);
  const [qrCameraStatus, setQrCameraStatus] = useState<string | null>(null);
  const [qrCopiedAccount, setQrCopiedAccount] = useState(false);
  const [qrProceeding, setQrProceeding] = useState(false);

  const [hostModalOpen, setHostModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newConnector, setNewConnector] = useState<ConnectorType>('Type 2');
  const [newPowerKw, setNewPowerKw] = useState(7.4);
  const [newPriceKwh, setNewPriceKwh] = useState(15);
  const [newLocality, setNewLocality] = useState('');
  const [newAddress, setNewAddress] = useState('');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [focusedChargerId, setFocusedChargerId] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);

  // Payment Gateway Checkout state
  const [checkoutBooking, setCheckoutBooking] = useState<ChargerBooking | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<PaymentOrder | null>(null);
  const [checkoutReceipt, setCheckoutReceipt] = useState<PaymentReceipt | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [upiId, setUpiId] = useState('evdriver@okaxis');
  const [cardNumber, setCardNumber] = useState('4532 8910 3412 8842');
  const [cardExpiry, setCardExpiry] = useState('09/29');
  const [cardCvv, setCardCvv] = useState('842');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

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
        const navUrl = buildGoogleMapsDirectionsUrl(ch.latitude, ch.longitude, userCoords);
        marker.bindPopup(
          `<div style="font-size:12px;line-height:1.4">
            <strong>${ch.title}</strong><br/>
            <span>${ch.connector_type} • ${ch.power_kw} kW • ₹${ch.price_per_kwh_inr}/kWh</span><br/>
            <a href="${navUrl}" target="_blank" rel="noreferrer" style="color:#0D3B2E;font-weight:700;text-decoration:underline;display:inline-block;margin-top:4px">
              Navigate in Google Maps →
            </a>
          </div>`,
        );
        marker.on('click', () => setFocusedChargerId(ch.id));
        marker.addTo(group);
      });
    } catch {
      // Safe fallback when SVG renderer is unavailable (e.g. jsdom)
    }
  }, [filteredChargers, userCoords]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setFeedback('Browser GPS is unavailable. Google Maps links still open directions directly.');
      return;
    }
    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setUserCoords(coords);
        mapRef.current?.setView([coords.lat, coords.lng], 13, { animate: true });
        setFeedback(`Origin locked at ${coords.lat}, ${coords.lng} for Google Maps turn-by-turn routes.`);
        setLocatingUser(false);
      },
      () => {
        setFeedback('Could not read GPS location. Check browser permission or open Google Maps directly.');
        setLocatingUser(false);
      },
      { timeout: 6000 },
    );
  };

  const handleOpenCheckout = async (booking: ChargerBooking) => {
    setCheckoutBooking(booking);
    setCheckoutReceipt(null);
    setCheckoutError(null);
    setCheckoutOrder(null);
    try {
      const order = await evApi.createPaymentOrder(booking.id);
      setCheckoutOrder(order);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to initialize payment order.');
    }
  };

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
      setFeedback(`Slot reserved for "${booking.charger_title}". Complete checkout to confirm.`);
      await handleOpenCheckout(booking);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to book charger.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmGatewayPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutBooking) return;
    setProcessingPayment(true);
    setCheckoutError(null);
    try {
      const order = checkoutOrder ?? (await evApi.createPaymentOrder(checkoutBooking.id));
      setCheckoutOrder(order);
      const receipt = await evApi.verifyPayment({
        order_id: order.order_id,
        payment_id: order.sandbox_payment_id,
        signature: order.sandbox_signature,
      });
      setCheckoutReceipt(receipt);
      setMyBookings((prev) =>
        prev.map((b) =>
          b.id === checkoutBooking.id ? { ...b, payment_status: 'paid' } : b,
        ),
      );
      setCheckoutBooking((prev) => (prev ? { ...prev, payment_status: 'paid' } : prev));
      setFeedback(`Payment verified! Receipt ${receipt.receipt_number} (₹${receipt.amount_inr}).`);
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Could not verify gateway transaction right now.',
      );
    } finally {
      setProcessingPayment(false);
    }
  };

  const stopQrCamera = () => {
    if (qrStreamRef.current) {
      qrStreamRef.current.getTracks().forEach((track) => track.stop());
      qrStreamRef.current = null;
    }
    setQrCameraActive(false);
  };

  useEffect(() => {
    if (!qrModalOpen) {
      stopQrCamera();
      setQrCameraStatus(null);
    }
    return () => stopQrCamera();
  }, [qrModalOpen]);

  const lookupQrToken = async (rawToken: string): Promise<EVCharger | null> => {
    const cleaned = rawToken.trim();
    if (!cleaned) return null;
    try {
      const found = await evApi.lookupQr(cleaned);
      setQrMatchedCharger(found);
      return found;
    } catch {
      const localMatch =
        chargers.find((c) => c.qr_token.toUpperCase() === cleaned.toUpperCase()) || null;
      setQrMatchedCharger(localMatch);
      if (!localMatch) {
        setFeedback(`No charger found for QR token "${cleaned}".`);
      }
      return localMatch;
    }
  };

  const openQrScannerWithToken = async (token?: string) => {
    setQrCopiedAccount(false);
    setQrCameraStatus(null);
    setQrModalOpen(true);
    if (token) {
      setQrInput(token);
      await lookupQrToken(token);
    } else {
      setQrMatchedCharger(null);
    }
  };

  const handleToggleQrCamera = async () => {
    if (qrCameraActive) {
      stopQrCamera();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setQrCameraStatus(
        'Live camera unavailable in this browser. Pick a station QR chip or enter a QR token below.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      qrStreamRef.current = stream;
      setQrCameraActive(true);
      setQrCameraStatus('Point camera at charger QR code standee...');
      if (qrVideoRef.current) {
        qrVideoRef.current.srcObject = stream;
      }

      const Detector = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
          };
        }
      ).BarcodeDetector;
      if (Detector) {
        const detector = new Detector({ formats: ['qr_code'] });
        const scanTick = async () => {
          if (!qrStreamRef.current || !qrVideoRef.current) return;
          try {
            const codes = await detector.detect(qrVideoRef.current);
            const rawValue = codes[0]?.rawValue?.trim();
            if (rawValue) {
              setQrInput(rawValue);
              stopQrCamera();
              await lookupQrToken(rawValue);
              return;
            }
          } catch {
            // Continue scanning next frame
          }
          if (qrStreamRef.current) {
            window.setTimeout(() => void scanTick(), 400);
          }
        };
        window.setTimeout(() => void scanTick(), 400);
      } else {
        setQrCameraStatus(
          'Camera active. Auto QR decode requires BarcodeDetector; enter code or click a station chip.',
        );
      }
    } catch {
      setQrCameraStatus(
        'Camera permission denied or unavailable. Enter QR token or pick a station chip below.',
      );
      stopQrCamera();
    }
  };

  const handleQrLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setQrCopiedAccount(false);
    await lookupQrToken(qrInput);
  };

  const handleQrPayAndReserve = async () => {
    if (!qrMatchedCharger) return;
    setQrProceeding(true);
    try {
      if (!user) {
        try {
          await login({
            email: 'evowner@solarconnect.demo',
            password: 'SolarDemo@123',
          });
        } catch {
          setQrModalOpen(false);
          navigate('/auth');
          return;
        }
      }
      const booking = await evApi.createBooking({
        charger_id: qrMatchedCharger.id,
        booking_date: bookingDate,
        time_slot: timeSlot,
        duration_hours: qrHours,
        estimated_kwh: qrEnergyKwh,
      });
      setMyBookings((prev) => [booking, ...prev]);
      setQrModalOpen(false);
      await handleOpenCheckout(booking);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to start QR checkout for this station.',
      );
    } finally {
      setQrProceeding(false);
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

  const availableCount = useMemo(
    () => chargers.filter((c) => c.is_available).length,
    [chargers],
  );
  const minTariff = useMemo(
    () =>
      chargers.length > 0
        ? Math.min(...chargers.map((c) => c.price_per_kwh_inr))
        : 11,
    [chargers],
  );
  const maxPowerKw = useMemo(
    () => (chargers.length > 0 ? Math.max(...chargers.map((c) => c.power_kw)) : 22),
    [chargers],
  );

  return (
    <div className="min-h-screen bg-canvas">
      <PublicNavbar />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-forest-900/10 pb-6">
          <div>
            <Badge tone="solar">
              <Zap className="h-3.5 w-3.5" /> Peer-to-Peer EV Charging Network
            </Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-forest-950 sm:text-4xl">
              EV Charging Marketplace
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
              Find verified private solar EV chargers near you, reserve a slot, scan QR check-in
              codes, and pay securely. Exact street addresses remain private until host acceptance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={() => navigate('/ev-rescue')}>
              Stranded? EV Rescue
            </Button>
            <Button variant="outline" onClick={() => void openQrScannerWithToken()}>
              <QrCode className="h-4 w-4" /> Scan / Enter QR
            </Button>
            <Button variant="secondary" onClick={() => setHostModalOpen(true)}>
              <Plus className="h-4 w-4" /> List My EV Charger
            </Button>
          </div>
        </div>

        {/* Network Telemetry Summary */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Verified Stations"
            value={`${chargers.length}`}
            numericValue={chargers.length}
            hint="Solar-ready residential & commercial"
            iconTone="gold"
            icon={<PlugZap className="h-5 w-5" />}
          />
          <StatCard
            label="Available Right Now"
            value={`${availableCount}`}
            numericValue={availableCount}
            trend="Live"
            hint="Instant slot reservation"
            iconTone="gold"
            icon={<Zap className="h-5 w-5" />}
          />
          <StatCard
            label="Starting Energy Tariff"
            value={`₹${minTariff}/kWh`}
            numericValue={minTariff}
            prefix="₹"
            suffix="/kWh"
            hint="Transparent host pricing"
            iconTone="neutral"
            icon={<IndianRupee className="h-5 w-5" />}
          />
          <StatCard
            label="Peak Fast DC Output"
            value={`${maxPowerKw} kW`}
            numericValue={maxPowerKw}
            decimals={1}
            suffix=" kW"
            hint="CCS2 & Type 2 supported"
            iconTone="neutral"
            icon={<Gauge className="h-5 w-5" />}
          />
        </div>

        {/* Filter Toolbar + Quick Connector Pills */}
        <Card className="mt-6 p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                placeholder="Filter by city (e.g. Bengaluru)"
                className="pl-10"
              />
            </div>
            <Select
              value={connectorFilter}
              onChange={(e) => setConnectorFilter(e.target.value)}
            >
              <option value="">All Connector Types</option>
              <option value="Type 2">Type 2</option>
              <option value="CCS2">CCS2 Fast DC</option>
              <option value="Bharat AC-001">Bharat AC-001</option>
              <option value="16A Socket">16A Socket</option>
            </Select>
            <Select
              value={minKwFilter}
              onChange={(e) => setMinKwFilter(Number(e.target.value))}
            >
              <option value={0}>Any Power Rating</option>
              <option value={7}>7+ kW AC Fast</option>
              <option value={20}>20+ kW High Power</option>
            </Select>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {['', 'Type 2', 'CCS2', 'Bharat AC-001'].map((conn) => (
                <button
                  key={conn || 'all'}
                  type="button"
                  onClick={() => setConnectorFilter(conn)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    connectorFilter === conn
                      ? 'bg-[#FFC857] text-[#0B0D11]'
                      : 'border border-slate-200 text-slate-600 hover:bg-forest-50'
                  }`}
                >
                  {conn || 'All Plugs'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleLocateMe}
                disabled={locatingUser}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-forest-900 transition hover:bg-forest-50"
              >
                <LocateFixed className="h-3.5 w-3.5 text-[#FFC857]" />
                {locatingUser
                  ? 'Locating GPS...'
                  : userCoords
                    ? 'GPS Origin Active'
                    : 'Use My GPS Origin'}
              </button>
              <span className="font-mono text-[11px] text-slate-500">
                Showing {filteredChargers.length} of {chargers.length} chargers
              </span>
            </div>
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
            {filteredChargers.map((ch, idx) => (
              <motion.div
                key={ch.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(idx * 0.04, 0.2) }}
                onClick={() => {
                  setFocusedChargerId(ch.id);
                  mapRef.current?.setView([ch.latitude, ch.longitude], 14, { animate: true });
                }}
              >
                <Card
                  className={`flex cursor-pointer flex-col justify-between gap-4 sm:flex-row sm:items-center ${
                    focusedChargerId === ch.id
                      ? 'border-[#FFC857]/50 ring-1 ring-[#FFC857]/25'
                      : 'hover:-translate-y-0.5 hover:border-[#FFC857]/30'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          ch.is_available ? 'bg-[#FFC857]' : 'bg-[#E63946]'
                        }`}
                      />
                      <h2 className="font-display text-lg font-bold text-forest-950">{ch.title}</h2>
                      <Badge tone="solar">{ch.connector_type}</Badge>
                      <Badge tone="forest">{ch.power_kw} kW</Badge>
                    </div>
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-forest-700" /> {ch.locality}, {ch.city} •
                      Host: <span className="font-semibold text-forest-950">{ch.host_name}</span>
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <Lock className="h-3 w-3" /> Address revealed after acceptance •{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void openQrScannerWithToken(ch.qr_token);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#FFC857]/40 bg-[#FFC857]/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#FFC857] transition hover:bg-[#FFC857]/20"
                      >
                        <QrCode className="h-3 w-3" /> {ch.qr_token} • QR Pay Account
                      </button>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {ch.amenities.map((a) => (
                        <Badge key={a} tone="slate">
                          {a}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="shrink-0 border-t border-slate-100 pt-3 text-left sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0 sm:text-right">
                    <p className="tabular-metric font-mono text-xl font-bold text-forest-950">
                      ₹{ch.price_per_kwh_inr}
                      <span className="text-xs font-normal text-slate-500">/kWh</span>
                    </p>
                    <p className="tabular-metric font-mono text-[11px] text-slate-500">
                      + ₹{ch.price_per_hour_inr}/hr parking
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 sm:flex-col sm:items-end">
                      <Button
                        className="w-full sm:w-auto"
                        disabled={!ch.is_available}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCharger(ch);
                        }}
                      >
                        {ch.is_available ? 'Book & Pay' : 'Unavailable'}
                      </Button>
                      <a
                        href={buildGoogleMapsDirectionsUrl(ch.latitude, ch.longitude, userCoords)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-forest-900 transition hover:border-[#FFC857]/60 hover:bg-forest-50 sm:w-auto"
                      >
                        <Navigation className="h-3.5 w-3.5 text-[#FFC857]" /> Navigate
                      </a>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Interactive Map */}
          <div className="lg:col-span-5">
            <Card className="sticky top-20 overflow-hidden p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-forest-950">
                  <PlugZap className="h-4 w-4 text-[#FFC857]" /> Nearby Chargers Map
                </span>
                <div className="flex items-center gap-2">
                  {(() => {
                    const focused = chargers.find((c) => c.id === focusedChargerId);
                    if (!focused) {
                      return (
                        <span className="font-mono text-[11px] text-slate-500">
                          {filteredChargers.length} listed • Click card to focus
                        </span>
                      );
                    }
                    return (
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          focused.latitude,
                          focused.longitude,
                          userCoords,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FFC857] px-2.5 py-1 text-[11px] font-bold text-[#0B0D11] transition hover:brightness-95"
                      >
                        <Navigation className="h-3 w-3" /> Google Maps: {focused.locality}
                      </a>
                    );
                  })()}
                </div>
              </div>
              <div
                ref={mapContainerRef}
                className="h-[420px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
              />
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

                    <div className="flex flex-wrap gap-2">
                      {(() => {
                        const matchedCharger = chargers.find((c) => c.id === b.charger_id);
                        if (!matchedCharger) return null;
                        return (
                          <a
                            href={buildGoogleMapsDirectionsUrl(
                              matchedCharger.latitude,
                              matchedCharger.longitude,
                              userCoords,
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-forest-900 transition hover:bg-forest-50"
                          >
                            <Navigation className="h-3.5 w-3.5 text-[#FFC857]" /> Navigate
                          </a>
                        );
                      })()}
                      {b.payment_status === 'unpaid' && b.status !== 'cancelled' && (
                        <Button size="sm" variant="secondary" onClick={() => handleOpenCheckout(b)}>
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
      <AnimatePresence>
      {selectedCharger && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            className="w-full max-w-lg"
          >
          <Card className="w-full shadow-elevated">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge tone="solar">{selectedCharger.connector_type}</Badge>
                <h2 className="mt-2 font-display text-xl font-bold text-forest-950">
                  Reserve {selectedCharger.title}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>
                    {selectedCharger.locality} •{' '}
                    <span className="font-mono tabular-metric">
                      ₹{selectedCharger.price_per_kwh_inr}/kWh
                    </span>
                  </span>
                  <a
                    href={buildGoogleMapsDirectionsUrl(
                      selectedCharger.latitude,
                      selectedCharger.longitude,
                      userCoords,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-forest-900 underline decoration-[#FFC857] hover:text-forest-700"
                  >
                    <Navigation className="h-3 w-3 text-[#FFC857]" /> Navigate via Google Maps
                  </a>
                </div>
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
                  <Input
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="mt-1 font-mono tabular-metric"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Time Slot</label>
                  <Input
                    type="text"
                    required
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="mt-1 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Duration (hrs)</label>
                  <Input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="mt-1 font-mono tabular-metric"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Est. Energy (kWh)</label>
                  <Input
                    type="number"
                    min={1}
                    max={150}
                    value={estimatedKwh}
                    onChange={(e) => setEstimatedKwh(Number(e.target.value))}
                    className="mt-1 font-mono tabular-metric"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-forest-50 p-3.5 text-xs">
                <div className="flex justify-between font-bold text-forest-950">
                  <span>Estimated Total</span>
                  <span className="font-mono tabular-metric">
                    ₹
                    {(
                      estimatedKwh * selectedCharger.price_per_kwh_inr +
                      durationHours * selectedCharger.price_per_hour_inr
                    ).toFixed(2)}
                  </span>
                </div>
                <p className="mt-1 flex items-center gap-1 text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5 text-forest-700" /> Proceeds directly to
                  SolarConnect Pay Gateway (UPI / Card / NetBanking) to lock your slot.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setSelectedCharger(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {user
                    ? submitting
                      ? 'Creating Slot Order...'
                      : 'Reserve & Proceed to Payment'
                    : 'Sign in to Book'}
                </Button>
              </div>
            </form>
          </Card>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Payment Gateway Checkout Modal */}
      <AnimatePresence>
      {checkoutBooking && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            className="w-full max-w-lg"
          >
            <Card className="w-full shadow-elevated">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="solar">SolarConnect Pay Gateway</Badge>
                    <Badge tone="forest">Sandbox Mode</Badge>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-bold text-forest-950">
                    {checkoutReceipt ? 'Slot Confirmed & Payment Verified' : 'Complete Slot Payment'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {checkoutBooking.charger_title} • {checkoutBooking.booking_date} (
                    {checkoutBooking.time_slot})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutBooking(null)}
                  className="rounded-lg p-1 text-slate-400"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {checkoutReceipt ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-forest-900/20 bg-forest-50/70 p-4 text-xs">
                    <div className="flex items-center gap-2 font-bold text-forest-950">
                      <CheckCircle2 className="h-4 w-4 text-[#FFC857]" />
                      Payment Verified via HMAC-SHA256 Gateway
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-slate-500">Receipt No</p>
                        <p className="font-mono font-bold text-forest-950">
                          {checkoutReceipt.receipt_number}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Amount Paid</p>
                        <p className="font-mono font-bold tabular-metric text-forest-950">
                          ₹{checkoutReceipt.amount_inr}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Order ID</p>
                        <p className="font-mono text-[11px] text-slate-600">
                          {checkoutReceipt.order_id}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Payment Ref</p>
                        <p className="font-mono text-[11px] text-slate-600">
                          {checkoutReceipt.payment_id}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between gap-2">
                    {(() => {
                      const ch = chargers.find((c) => c.id === checkoutBooking.charger_id);
                      if (!ch) return <span />;
                      return (
                        <a
                          href={buildGoogleMapsDirectionsUrl(ch.latitude, ch.longitude, userCoords)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFC857] px-4 py-2 text-xs font-bold text-[#0B0D11] transition hover:brightness-95"
                        >
                          <Navigation className="h-3.5 w-3.5" /> Navigate on Google Maps
                        </a>
                      );
                    })()}
                    <Button onClick={() => setCheckoutBooking(null)}>Done</Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleConfirmGatewayPayment} className="mt-4 space-y-4">
                  <div className="flex items-center justify-between rounded-xl bg-forest-50 p-3.5 text-xs">
                    <div>
                      <p className="font-semibold text-forest-950">Payable Amount</p>
                      <p className="text-[11px] text-slate-500">
                        {checkoutBooking.estimated_kwh} kWh • {checkoutBooking.duration_hours} hrs •{' '}
                        {checkoutOrder ? `Order ${checkoutOrder.order_id}` : 'Generating order...'}
                      </p>
                    </div>
                    <span className="font-mono text-2xl font-bold tabular-metric text-forest-950">
                      ₹{checkoutBooking.gross_amount_inr}
                    </span>
                  </div>

                  {(() => {
                    const matched = chargers.find((c) => c.id === checkoutBooking.charger_id);
                    const hostAccount = buildHostPaymentAccount(
                      matched ?? {
                        host_id: checkoutBooking.host_id,
                        host_name: checkoutBooking.host_name,
                        qr_token: `SC-EV-${checkoutBooking.charger_id.slice(-6).toUpperCase()}`,
                        locality: checkoutBooking.locality,
                        city: 'Bengaluru',
                      },
                    );
                    return (
                      <div className="rounded-xl border border-[#FFC857]/35 bg-forest-50/60 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 font-bold text-forest-950">
                            <Landmark className="h-3.5 w-3.5 text-[#FFC857]" /> Crediting Host Account
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            IFSC {hostAccount.ifscCode}
                          </span>
                        </div>
                        <p className="mt-1 font-semibold text-forest-900">
                          {hostAccount.accountHolder} •{' '}
                          <span className="font-mono text-[11px]">{hostAccount.upiId}</span>
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          Settlement Acct: {hostAccount.settlementAccountNo} ({hostAccount.bankName})
                        </p>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    {[
                      { id: 'upi' as const, label: 'UPI / QR', icon: <Smartphone className="h-3.5 w-3.5" /> },
                      { id: 'card' as const, label: 'Card', icon: <CreditCard className="h-3.5 w-3.5" /> },
                      { id: 'netbanking' as const, label: 'NetBanking', icon: <Building2 className="h-3.5 w-3.5" /> },
                    ].map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentMethod(method.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 font-semibold transition ${
                          paymentMethod === method.id
                            ? 'border-[#FFC857] bg-[#FFC857] text-[#0B0D11]'
                            : 'border-slate-200 text-slate-600 hover:bg-forest-50'
                        }`}
                      >
                        {method.icon} {method.label}
                      </button>
                    ))}
                  </div>

                  {paymentMethod === 'upi' && (
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-3.5">
                      <div className="rounded-lg bg-white p-2">
                        {(() => {
                          const matched = chargers.find((c) => c.id === checkoutBooking.charger_id);
                          const acct = buildHostPaymentAccount(
                            matched ?? {
                              host_id: checkoutBooking.host_id,
                              host_name: checkoutBooking.host_name,
                              qr_token: 'SC-EV-DIRECT',
                              locality: checkoutBooking.locality,
                              city: 'Bengaluru',
                            },
                          );
                          return (
                            <QRCodeSVG
                              value={acct.buildUpiUri(
                                checkoutBooking.gross_amount_inr,
                                checkoutBooking.id,
                              )}
                              size={88}
                            />
                          );
                        })()}
                      </div>
                      <div className="min-w-[200px] flex-1 space-y-2 text-xs">
                        <label className="block font-semibold text-slate-700">
                          UPI ID / Instant Handle
                        </label>
                        <Input
                          type="text"
                          required
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="username@okaxis"
                          className="font-mono text-xs"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {['GPay', 'PhonePe', 'Paytm'].map((app) => (
                            <span
                              key={app}
                              className="rounded-md bg-forest-50 px-2 py-0.5 text-[11px] font-semibold text-forest-900"
                            >
                              {app} Supported
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'card' && (
                    <div className="space-y-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700">
                          Test Card Number (Sandbox)
                        </label>
                        <Input
                          type="text"
                          required
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="mt-1 font-mono tabular-metric"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold text-slate-700">Expiry</label>
                          <Input
                            type="text"
                            required
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            className="mt-1 font-mono tabular-metric"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700">CVV</label>
                          <Input
                            type="password"
                            required
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value)}
                            className="mt-1 font-mono tabular-metric"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'netbanking' && (
                    <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 text-xs">
                      <label className="block font-semibold text-slate-700">Select Bank</label>
                      <Select
                        value={selectedBank}
                        onChange={(e) => setSelectedBank(e.target.value)}
                      >
                        <option value="HDFC Bank">HDFC Bank</option>
                        <option value="ICICI Bank">ICICI Bank</option>
                        <option value="State Bank of India">State Bank of India</option>
                        <option value="Axis Bank">Axis Bank</option>
                      </Select>
                    </div>
                  )}

                  {checkoutError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      {checkoutError}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="flex items-center gap-1 text-[11px] text-slate-500">
                      <ShieldCheck className="h-3.5 w-3.5 text-forest-700" /> Sandbox checkout • Zero real charge
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCheckoutBooking(null)}
                      >
                        Pay Later
                      </Button>
                      <Button type="submit" disabled={processingPayment}>
                        <CreditCard className="h-3.5 w-3.5" />
                        {processingPayment
                          ? 'Verifying Payment...'
                          : `Pay ₹${checkoutBooking.gross_amount_inr}`}
                      </Button>
                    </div>
                  </div>
                </form>
              )}
            </Card>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* QR Scanner -> Host Account & Gateway Modal */}
      <AnimatePresence>
      {qrModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-lg shadow-elevated">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <Badge tone="solar">QR Scan to Merchant Account</Badge>
                <h2 className="mt-1.5 font-display text-lg font-bold text-forest-950">
                  Charger QR Check-In &amp; Pay Account
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close QR scanner"
                onClick={() => setQrModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-forest-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleQrLookup} className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Scan or Enter Charger QR Token
                </label>
                <button
                  type="button"
                  onClick={() => void handleToggleQrCamera()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-forest-900 transition hover:bg-forest-50"
                >
                  <Camera className="h-3.5 w-3.5 text-[#FFC857]" />
                  {qrCameraActive ? 'Stop Camera' : 'Use Camera Scanner'}
                </button>
              </div>

              {qrCameraActive && (
                <div className="overflow-hidden rounded-xl border border-[#FFC857]/40 bg-black">
                  <video ref={qrVideoRef} autoPlay playsInline muted className="h-44 w-full object-cover" />
                </div>
              )}
              {qrCameraStatus && (
                <p className="text-[11px] text-slate-500">{qrCameraStatus}</p>
              )}

              <div className="flex gap-2">
                <Input
                  type="text"
                  required
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="SC-EV-IND001"
                  className="flex-1 font-mono"
                />
                <Button type="submit">Scan &amp; Fetch Account</Button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                <span className="text-slate-500">Quick station QRs:</span>
                {chargers.slice(0, 4).map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setQrInput(ch.qr_token);
                      void lookupQrToken(ch.qr_token);
                    }}
                    className={`rounded-md px-2 py-0.5 font-mono font-semibold transition ${
                      qrMatchedCharger?.id === ch.id
                        ? 'bg-[#FFC857] text-[#0B0D11]'
                        : 'border border-slate-200 text-slate-600 hover:bg-forest-50'
                    }`}
                  >
                    {ch.qr_token}
                  </button>
                ))}
              </div>
            </form>

            {qrMatchedCharger && (() => {
              const hostAccount = buildHostPaymentAccount(qrMatchedCharger);
              const estTotal =
                qrEnergyKwh * qrMatchedCharger.price_per_kwh_inr +
                qrHours * qrMatchedCharger.price_per_hour_inr;
              return (
                <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold text-forest-950">
                        {qrMatchedCharger.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {qrMatchedCharger.connector_type} • {qrMatchedCharger.power_kw} kW •{' '}
                        {qrMatchedCharger.locality}, {qrMatchedCharger.city}
                      </p>
                    </div>
                    <a
                      href={buildGoogleMapsDirectionsUrl(
                        qrMatchedCharger.latitude,
                        qrMatchedCharger.longitude,
                        userCoords,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-forest-900 hover:bg-forest-50"
                    >
                      <Navigation className="h-3 w-3 text-[#FFC857]" /> Google Maps
                    </a>
                  </div>

                  {/* Verified Host Payment Account Card */}
                  <div className="rounded-2xl border border-[#FFC857]/40 bg-forest-50/70 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-bold text-forest-950">
                        <Landmark className="h-4 w-4 text-[#FFC857]" /> Verified Host Account Details
                      </span>
                      <Badge tone="forest">Escrow Protected</Badge>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      <div className="rounded-xl bg-white p-2 shadow-sm">
                        <QRCodeSVG
                          value={hostAccount.buildUpiUri(estTotal, qrMatchedCharger.qr_token)}
                          size={92}
                        />
                      </div>
                      <div className="min-w-[200px] flex-1 space-y-1.5">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-500">
                            Account Holder
                          </span>
                          <p className="font-bold text-forest-950">{hostAccount.accountHolder}</p>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-500">
                            Verified UPI Account ID
                          </span>
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-xs font-semibold text-[#FFC857]">
                              {hostAccount.upiId}
                            </code>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(hostAccount.upiId);
                                setQrCopiedAccount(true);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-white"
                            >
                              <Copy className="h-2.5 w-2.5" />
                              {qrCopiedAccount ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-slate-500">
                              Settlement Account
                            </span>
                            <p className="font-mono text-[11px] font-semibold text-forest-950">
                              {hostAccount.settlementAccountNo}
                            </p>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-slate-500">
                              IFSC Code
                            </span>
                            <p className="font-mono text-[11px] font-semibold text-forest-950">
                              {hostAccount.ifscCode}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Charge Amount Controls */}
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700">Energy (kWh)</label>
                      <Input
                        type="number"
                        min={1}
                        max={150}
                        value={qrEnergyKwh}
                        onChange={(e) => setQrEnergyKwh(Math.max(1, Number(e.target.value)))}
                        className="mt-1 font-mono tabular-metric"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700">Duration (hrs)</label>
                      <Input
                        type="number"
                        min={0.5}
                        max={12}
                        step={0.5}
                        value={qrHours}
                        onChange={(e) => setQrHours(Math.max(0.5, Number(e.target.value)))}
                        className="mt-1 font-mono tabular-metric"
                      />
                    </div>
                    <div className="rounded-xl bg-forest-50 px-3 py-2 text-right">
                      <span className="text-[10px] text-slate-500">Payable Total</span>
                      <p className="font-mono text-base font-bold tabular-metric text-forest-950">
                        ₹{estTotal.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setDurationHours(qrHours);
                        setEstimatedKwh(qrEnergyKwh);
                        setQrModalOpen(false);
                        setSelectedCharger(qrMatchedCharger);
                      }}
                    >
                      Customize Slot Time
                    </Button>
                    <Button
                      type="button"
                      disabled={qrProceeding || !qrMatchedCharger.is_available}
                      onClick={() => void handleQrPayAndReserve()}
                    >
                      <CreditCard className="h-4 w-4" />
                      {qrProceeding
                        ? 'Opening Payment Gateway...'
                        : `Proceed to Payment Gateway (₹${estTotal.toFixed(2)})`}
                    </Button>
                  </div>
                </div>
              );
            })()}
          </Card>
        </motion.div>
      )}
      </AnimatePresence>

      {/* List New Charger Modal */}
      <AnimatePresence>
      {hostModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-lg shadow-elevated">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">
                List Your Private EV Charger
              </h2>
              <button type="button" onClick={() => setHostModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateCharger} className="mt-4 space-y-3">
              <Input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Charger title (e.g. Jayanagar Solar EV Point)"
              />
              <div className="grid grid-cols-3 gap-2">
                <Select
                  value={newConnector}
                  onChange={(e) => setNewConnector(e.target.value as ConnectorType)}
                  className="text-xs"
                >
                  <option value="Type 2">Type 2</option>
                  <option value="CCS2">CCS2</option>
                  <option value="Bharat AC-001">Bharat AC-001</option>
                  <option value="16A Socket">16A Socket</option>
                </Select>
                <Input
                  type="number"
                  step={0.1}
                  value={newPowerKw}
                  onChange={(e) => setNewPowerKw(Number(e.target.value))}
                  placeholder="kW"
                  className="font-mono text-xs tabular-metric"
                />
                <Input
                  type="number"
                  value={newPriceKwh}
                  onChange={(e) => setNewPriceKwh(Number(e.target.value))}
                  placeholder="₹/kWh"
                  className="font-mono text-xs tabular-metric"
                />
              </div>
              <Input
                type="text"
                required
                value={newLocality}
                onChange={(e) => setNewLocality(e.target.value)}
                placeholder="Public locality (e.g. Jayanagar 4th Block)"
              />
              <Input
                type="text"
                required
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Exact street address (shared only after booking accepted)"
              />
              <Button type="submit" className="w-full">
                {user ? 'Publish Charger Listing' : 'Sign in to List Charger'}
              </Button>
            </form>
          </Card>
        </motion.div>
      )}
      </AnimatePresence>

      <Footer />
    </div>
  );
};
