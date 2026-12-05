import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BatteryCharging,
  CalendarCheck,
  Car,
  CheckCircle2,
  CreditCard,
  Heart,
  Landmark,
  LocateFixed,
  MapPin,
  QrCode,
  Receipt,
  Star,
  Zap,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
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
import {
  WorkspaceSettingsSection,
  WorkspaceSupportSection,
} from '../../components/layout/WorkspaceSharedSections';
import { ROLE_WORKSPACE_CONFIGS } from '../../config/dashboardNav';
import { dashboardApi } from '../../services/dashboardApi';
import { useLiveLocation } from '../../hooks/useLiveLocation';
import { evApi, FALLBACK_CHARGERS } from '../../services/evApi';
import {
  BookingPaymentGatewayModal,
  type CheckoutFlowMode,
} from '../../components/ev/BookingPaymentGatewayModal';
import { QrCameraScanner } from '../../components/ev/QrCameraScanner';
import { buildHostPaymentAccount, extractQrTokenFromScan } from '../../utils/evPaymentAccount';
import {
  buildGoogleMapsDirectionsUrl,
  estimateDriveMinutes,
  haversineKm,
} from '../../utils/location';
import type { ChargerBooking, EVCharger, PaymentReceipt } from '../../types/ev';
import type { EVOwnerDashboardData } from '../../types/dashboard';
import { Badge, Button, Card, Input, Select, StatCard } from '../../components/ui/Primitives';
import {
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
} from '../../components/ui/DashboardStates';

export const EVOwnerDashboardPage: React.FC = () => {
  const { section = 'overview' } = useParams<{ section?: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<EVOwnerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filters & QR
  const [connectorFilter, setConnectorFilter] = useState('');
  const [qrInput, setQrInput] = useState('SC-EV-IND001');
  const [qrResult, setQrResult] = useState<string | null>(null);
  const [qrCharger, setQrCharger] = useState<EVCharger | null>(null);
  const [qrEnergyKwh, setQrEnergyKwh] = useState(12);
  const [qrPaying, setQrPaying] = useState(false);
  const [qrReceipt, setQrReceipt] = useState<PaymentReceipt | null>(null);
  const [checkoutBooking, setCheckoutBooking] = useState<ChargerBooking | null>(null);
  const [checkoutMode, setCheckoutMode] = useState<CheckoutFlowMode>('gateway');

  const {
    coords: liveCoords,
    isTracking: trackingLive,
    startTracking: startLiveGps,
    stopTracking: stopLiveGps,
  } = useLiveLocation();

  // EV Profile Form
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [evConnector, setEvConnector] = useState('CCS2');
  const [batteryKwh, setBatteryKwh] = useState(40.5);
  const [regNo, setRegNo] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardApi.getEvOwner();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load EV Owner dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const config = ROLE_WORKSPACE_CONFIGS.ev_owner;
  const currentNav = config.navItems.find((i) => i.slug === section) || config.navItems[0];

  const handleBookQuick = async (chargerId: string) => {
    try {
      const booking = await evApi.createBooking({
        charger_id: chargerId,
        booking_date: '2026-12-18',
        time_slot: '11:00 - 13:00',
        duration_hours: 2,
        estimated_kwh: 14,
      });
      setFeedback(
        'Slot held (UNPAID)! Choose Payment Gateway, Scan QR, or Show Your QR below to pay.',
      );
      setCheckoutMode('gateway');
      setCheckoutBooking(booking);
      void loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not book slot.');
    }
  };

  const openDashboardCheckout = (
    b: NonNullable<EVOwnerDashboardData>['bookings'][number],
    mode: CheckoutFlowMode,
  ) => {
    const matchedDashCharger = data?.nearby_chargers.find((c) => c.id === b.charger_id);
    const fullBooking: ChargerBooking = {
      id: b.id,
      charger_id: b.charger_id,
      charger_title: b.charger_title,
      connector_type: matchedDashCharger?.connector_type || 'Type 2',
      locality: b.locality,
      revealed_address: b.revealed_address,
      driver_id: 'self',
      driver_name: 'EV Driver',
      host_id: `host-${b.charger_id.slice(-4)}`,
      host_name: 'SolarConnect Verified Host',
      booking_date: b.booking_date,
      time_slot: b.time_slot,
      duration_hours: b.duration_hours,
      estimated_kwh: b.estimated_kwh,
      gross_amount_inr: b.gross_amount_inr,
      platform_fee_inr: Number((b.gross_amount_inr * 0.1).toFixed(2)),
      host_net_inr: Number((b.gross_amount_inr * 0.9).toFixed(2)),
      payment_status: (b.payment_status as ChargerBooking['payment_status']) || 'unpaid',
      status: (b.status as ChargerBooking['status']) || 'pending',
      actual_kwh_delivered: null,
      created_at: new Date().toISOString(),
    };
    setCheckoutMode(mode);
    setCheckoutBooking(fullBooking);
  };

  const handleToggleFavorite = async (chargerId: string) => {
    try {
      await dashboardApi.toggleFavoriteCharger(chargerId);
      void loadData();
    } catch {
      setFeedback('Could not update favourites.');
    }
  };

  const lookupQrToken = async (raw: string) => {
    const cleaned = extractQrTokenFromScan(raw);
    setQrReceipt(null);
    try {
      const ch = await evApi.lookupQr(cleaned);
      setQrCharger(ch);
      setQrResult(
        `Verified Station: ${ch.title} (${ch.connector_type}, ${ch.power_kw} kW, ₹${ch.price_per_kwh_inr}/kWh) at ${ch.locality}`,
      );
    } catch {
      const tokenUpper = cleaned.toUpperCase();
      const dashMatch = data?.nearby_chargers.find(
        (c) => c.qr_token.toUpperCase() === tokenUpper,
      );
      const fallbackMatch: EVCharger | null =
        FALLBACK_CHARGERS.find((c) => c.qr_token.toUpperCase() === tokenUpper) ||
        (dashMatch
          ? {
              id: dashMatch.id,
              host_id: `host-${dashMatch.id.slice(-4)}`,
              host_name: 'SolarConnect Verified Host',
              title: dashMatch.title,
              connector_type: dashMatch.connector_type as EVCharger['connector_type'],
              power_kw: dashMatch.power_kw,
              price_per_kwh_inr: dashMatch.price_per_kwh_inr,
              price_per_hour_inr: 20,
              city: dashMatch.city,
              locality: dashMatch.locality,
              full_address: null,
              latitude: dashMatch.latitude,
              longitude: dashMatch.longitude,
              amenities: ['Solar Powered'],
              availability_hours: '07:00 - 22:00',
              qr_token: dashMatch.qr_token,
              is_available: dashMatch.is_available,
              is_verified: true,
            }
          : null);
      setQrCharger(fallbackMatch);
      setQrResult(
        fallbackMatch
          ? `Verified Station: ${fallbackMatch.title} (${fallbackMatch.connector_type}, ${fallbackMatch.power_kw} kW, ₹${fallbackMatch.price_per_kwh_inr}/kWh) at ${fallbackMatch.locality}`
          : 'No verified EV charger found for that QR code.',
      );
    }
  };

  const handleQrLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await lookupQrToken(qrInput);
  };

  const handlePayQrStation = async () => {
    if (!qrCharger) return;
    setQrPaying(true);
    try {
      const booking = await evApi.createBooking({
        charger_id: qrCharger.id,
        booking_date: '2026-12-18',
        time_slot: '11:00 - 13:00',
        duration_hours: 2,
        estimated_kwh: qrEnergyKwh,
      });
      const order = await evApi.createPaymentOrder(booking.id);
      const receipt = await evApi.verifyPayment({
        order_id: order.order_id,
        payment_id: order.sandbox_payment_id,
        signature: order.sandbox_signature,
      });
      setQrReceipt(receipt);
      setFeedback(`QR Payment verified! Receipt ${receipt.receipt_number} (₹${receipt.amount_inr}).`);
      void loadData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to process QR payment.');
    } finally {
      setQrPaying(false);
    }
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dashboardApi.addEvVehicle({
        make,
        model,
        vehicle_type: 'Electric Car',
        connector_type: evConnector,
        battery_kwh: batteryKwh,
        registration_no: regNo || null,
      });
      setMake('');
      setModel('');
      setRegNo('');
      setFeedback('Saved EV to your profile.');
      void loadData();
    } catch {
      setFeedback('Could not add EV.');
    }
  };

  const renderSection = () => {
    if (loading) return <DashboardSkeleton />;
    if (error || !data) {
      return <DashboardErrorState message={error || 'Unable to load EV Owner data.'} onRetry={loadData} />;
    }

    const s = data.summary;

    switch (section) {
      case 'find-nearby-chargers':
      case 'favourite-chargers': {
        const list = (
          section === 'favourite-chargers'
            ? data.nearby_chargers.filter((c) => c.is_favorite)
            : data.nearby_chargers
        ).filter((c) => !connectorFilter || c.connector_type === connectorFilter);

        return (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={trackingLive ? 'secondary' : 'outline'}
                  onClick={() => (trackingLive ? stopLiveGps() : startLiveGps())}
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  {trackingLive && liveCoords
                    ? `Live GPS (${liveCoords.lat}, ${liveCoords.lng})`
                    : trackingLive
                      ? 'Stop Live GPS'
                      : 'Live GPS Distance'}
                </Button>
                <Select
                  value={connectorFilter}
                  onChange={(e) => setConnectorFilter(e.target.value)}
                  className="w-44 py-1.5 text-xs"
                >
                  <option value="">All Connectors</option>
                  <option value="Type 2">Type 2</option>
                  <option value="CCS2">CCS2</option>
                  <option value="Bharat AC-001">Bharat AC-001</option>
                </Select>
              </div>
            </div>
            {list.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No matching chargers"
                  description="Clear the connector filter or favourite a charger from Find Nearby Chargers."
                />
              </div>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {list.map((c) => {
                  const distKm = liveCoords
                    ? haversineKm(liveCoords.lat, liveCoords.lng, c.latitude, c.longitude)
                    : null;
                  return (
                  <div key={c.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-forest-950">{c.title}</p>
                        <p className="text-slate-500">
                          {c.locality}, {c.city} • {c.connector_type} • {c.power_kw} kW
                          {distKm !== null && (
                            <span className="ml-1 font-mono font-semibold text-[#FFC857]">
                              • {distKm} km (~{estimateDriveMinutes(distKm)}m)
                            </span>
                          )}
                        </p>
                      </div>
                      <Badge tone={c.is_available ? 'solar' : 'slate'}>
                        ₹{c.price_per_kwh_inr}/kWh
                      </Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => handleBookQuick(c.id)}>
                        Book Slot
                      </Button>
                      <Button
                        size="sm"
                        variant={c.is_favorite ? 'secondary' : 'outline'}
                        onClick={() => handleToggleFavorite(c.id)}
                      >
                        <Heart className="h-3.5 w-3.5" />{' '}
                        {c.is_favorite ? 'Favourited' : 'Save Favourite'}
                      </Button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </Card>
        );
      }

      case 'interactive-charging-map':
        return (
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-forest-950">
                  Interactive Charging Map
                </h2>
                <p className="text-xs text-slate-600">
                  View live verified solar-powered charging pins and reserve time slots.
                </p>
              </div>
              <Button onClick={() => navigate('/ev-charging')}>
                <MapPin className="h-4 w-4" /> Open Full Interactive Charger Map
              </Button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {data.nearby_chargers.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3">
                  <p className="font-bold text-forest-950">{c.title}</p>
                  <p className="mt-0.5 text-slate-500">
                    ({c.latitude.toFixed(4)}, {c.longitude.toFixed(4)}) • {c.connector_type}
                  </p>
                  <a
                    href={buildGoogleMapsDirectionsUrl(c.latitude, c.longitude, liveCoords)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block font-semibold text-forest-800 hover:underline"
                  >
                    Open Pin in Google Maps →
                  </a>
                </div>
              ))}
            </div>
          </Card>
        );

      case 'scan-qr-code':
        return (
          <Card>
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-forest-800" />
              <h2 className="font-display text-lg font-bold text-forest-950">Scan Station QR Code</h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Use live camera, upload a QR screenshot, or enter the station QR code (e.g.{' '}
              <code>SC-EV-IND001</code>).
            </p>
            <div className="mt-4">
              <QrCameraScanner
                onDecoded={(token) => {
                  setQrInput(token);
                  void lookupQrToken(token);
                }}
              />
            </div>
            <form onSubmit={handleQrLookup} className="mt-3 flex flex-wrap gap-2">
              <Input
                type="text"
                required
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Enter QR token..."
                className="w-64 font-mono"
              />
              <Button type="submit">Verify Charger QR</Button>
            </form>
            {qrResult && (
              <div className="mt-4 rounded-xl bg-forest-50 p-3 text-xs font-semibold text-forest-950">
                {qrResult}
              </div>
            )}
            {qrCharger && (() => {
              const hostAcct = buildHostPaymentAccount(qrCharger);
              const qrTotal =
                qrEnergyKwh * qrCharger.price_per_kwh_inr + 2 * qrCharger.price_per_hour_inr;
              return (
                <div className="mt-4 rounded-2xl border border-[#FFC857]/40 bg-forest-50/70 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold text-forest-950">
                      <Landmark className="h-4 w-4 text-[#FFC857]" /> Host Payment Account
                    </span>
                    <Badge tone="solar">Escrow Verified</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <div className="rounded-xl bg-white p-2">
                      <QRCodeSVG
                        value={hostAcct.buildUpiUri(qrTotal, qrCharger.qr_token)}
                        size={86}
                      />
                    </div>
                    <div className="min-w-[210px] flex-1 space-y-1">
                      <p className="font-bold text-forest-950">{hostAcct.accountHolder}</p>
                      <p className="font-mono text-[#FFC857]">{hostAcct.upiId}</p>
                      <p className="font-mono text-[11px] text-slate-600">
                        Acct: {hostAcct.settlementAccountNo} • IFSC: {hostAcct.ifscCode}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 pt-1">
                        <Input
                          type="number"
                          min={1}
                          max={150}
                          value={qrEnergyKwh}
                          onChange={(e) => setQrEnergyKwh(Math.max(1, Number(e.target.value)))}
                          className="h-8 w-24 font-mono text-xs tabular-metric"
                        />
                        <span className="text-slate-500">kWh</span>
                        <Button
                          size="sm"
                          disabled={qrPaying}
                          onClick={() => void handlePayQrStation()}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {qrPaying ? 'Processing...' : `Pay ₹${qrTotal.toFixed(2)} via Gateway`}
                        </Button>
                      </div>
                    </div>
                  </div>
                  {qrReceipt && (
                    <p className="mt-3 rounded-lg bg-forest-900 px-3 py-2 font-mono text-[11px] text-white">
                      Confirmed! Receipt {qrReceipt.receipt_number} • ₹{qrReceipt.amount_inr} paid to{' '}
                      {hostAcct.upiId}
                    </p>
                  )}
                </div>
              );
            })()}
          </Card>
        );

      case 'my-bookings':
      case 'active-charging-session':
      case 'charging-history': {
        const filtered =
          section === 'active-charging-session'
            ? data.bookings.filter((b) => b.status === 'active' || b.status === 'confirmed')
            : section === 'charging-history'
              ? data.bookings.filter((b) => b.status === 'completed')
              : data.bookings;

        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
            {filtered.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title={`No ${currentNav.label.toLowerCase()} found`}
                  description="Reserve a charging slot from Find Nearby Chargers to view booking confirmations and sessions."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {filtered.map((b) => (
                  <div key={b.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-forest-950">{b.charger_title}</p>
                        <p className="text-slate-500">
                          {b.booking_date} • {b.time_slot} • {b.estimated_kwh} kWh est. • ₹
                          {b.gross_amount_inr}
                        </p>
                        {b.revealed_address && (
                          <p className="mt-1 font-semibold text-forest-800">
                            Station Address: {b.revealed_address}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={b.payment_status === 'paid' ? 'solar' : 'rose'}>
                          {b.status} •{' '}
                          {b.payment_status === 'paid' ? 'Paid' : 'Payment Pending (Unpaid)'}
                        </Badge>
                        {b.payment_status !== 'paid' && b.status !== 'cancelled' && (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openDashboardCheckout(b, 'gateway')}
                            >
                              <CreditCard className="h-3.5 w-3.5" /> Pay Gateway ₹
                              {b.gross_amount_inr}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openDashboardCheckout(b, 'scan_qr')}
                            >
                              <QrCode className="h-3.5 w-3.5" /> Scan / Show QR
                            </Button>
                          </>
                        )}
                        {b.payment_status === 'paid' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openDashboardCheckout(b, 'show_qr')}
                          >
                            <QrCode className="h-3.5 w-3.5" /> Show QR Pass
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      }

      case 'payments-and-receipts':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">Payments &amp; Receipts</h2>
            {data.receipts.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No payment receipts yet"
                  description="HMAC-verified EV charging receipts appear here once checkout completes."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-xs">
                {data.receipts.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                    <div>
                      <p className="font-mono font-bold text-forest-950">{r.receipt_number}</p>
                      <p className="text-slate-500">Amount: ₹{r.amount_inr}</p>
                    </div>
                    <Badge tone="solar">{r.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );

      case 'my-ev-profile':
        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <h2 className="font-display text-lg font-bold text-forest-950">Add Electric Vehicle</h2>
              <form onSubmit={handleAddVehicle} className="mt-4 space-y-3 text-xs">
                <Input
                  type="text"
                  required
                  value={make}
                  onChange={(e) => setMake(e.target.value)}
                  placeholder="Make (e.g., Tata, Ather, MG)"
                />
                <Input
                  type="text"
                  required
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Model (e.g., Nexon EV Max)"
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    value={evConnector}
                    onChange={(e) => setEvConnector(e.target.value)}
                  >
                    <option value="CCS2">CCS2</option>
                    <option value="Type 2">Type 2</option>
                    <option value="Bharat AC-001">Bharat AC-001</option>
                  </Select>
                  <Input
                    type="number"
                    step="0.5"
                    value={batteryKwh}
                    onChange={(e) => setBatteryKwh(Number(e.target.value))}
                    className="font-mono tabular-metric"
                  />
                </div>
                <Input
                  type="text"
                  value={regNo}
                  onChange={(e) => setRegNo(e.target.value)}
                  placeholder="Registration No (optional)"
                  className="font-mono"
                />
                <Button type="submit">Save EV Profile</Button>
              </form>
            </Card>
            <Card className="lg:col-span-7">
              <h2 className="font-display text-lg font-bold text-forest-950">
                My Electric Vehicles ({data.vehicles.length})
              </h2>
              {data.vehicles.length === 0 ? (
                <div className="mt-4">
                  <DashboardEmptyState
                    title="No EV added yet"
                    description="Register your EV battery capacity & connector to filter compatible chargers."
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-2.5 text-xs">
                  {data.vehicles.map((v) => (
                    <div key={v.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                      <div>
                        <p className="font-bold text-forest-950">
                          {v.make} {v.model}
                        </p>
                        <p className="text-slate-500">
                          {v.connector_type} • {v.battery_kwh} kWh {v.registration_no ? `• ${v.registration_no}` : ''}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await dashboardApi.deleteEvVehicle(v.id);
                          void loadData();
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        );

      case 'reviews':
        return (
          <Card>
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 text-forest-800" />
              <h2 className="font-display text-lg font-bold text-forest-950">Station Reviews</h2>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Completed charging sessions allow you to rate host cleanliness, uptime, and signage accuracy.
            </p>
          </Card>
        );

      case 'support':
        return <WorkspaceSupportSection roleScope="ev_owner" />;

      case 'settings':
        return <WorkspaceSettingsSection />;

      default:
        return (
          <div className="space-y-6">
            <QuickActionPanel actions={config.quickActions} />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Nearby Chargers"
                value={`${s.nearby_chargers_count}`}
                hint={`${s.favorite_count} saved favourites`}
                icon={<Zap className="h-5 w-5" />}
              />
              <StatCard
                label="Upcoming Bookings"
                value={`${s.upcoming_bookings}`}
                hint={`${s.active_sessions} active session`}
                icon={<CalendarCheck className="h-5 w-5" />}
              />
              <StatCard
                label="Energy Charged"
                value={`${s.total_kwh_charged} kWh`}
                hint={`${s.completed_sessions} completed sessions`}
                icon={<BatteryCharging className="h-5 w-5" />}
              />
              <StatCard
                label="Charging Spend"
                value={`₹${s.total_spent_inr.toLocaleString('en-IN')}`}
                hint={`${data.vehicles.length} registered EV(s)`}
                icon={<Receipt className="h-5 w-5" />}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <h2 className="font-display text-lg font-bold text-forest-950">
                  Monthly EV Charging Energy (kWh)
                </h2>
                <div className="mt-4 h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charging_series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="kwh" fill="#0d3b2e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-forest-950">My EV &amp; Need SOS?</h2>
                  <Car className="h-4 w-4 text-forest-700" />
                </div>
                <div className="mt-3 space-y-2.5 text-xs">
                  {data.vehicles.map((v) => (
                    <div key={v.id} className="rounded-xl bg-forest-50 p-3">
                      <p className="font-bold text-forest-950">
                        {v.make} {v.model}
                      </p>
                      <p className="text-slate-600">
                        {v.connector_type} • {v.battery_kwh} kWh
                      </p>
                    </div>
                  ))}
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="font-bold text-amber-950">Stranded on the road?</p>
                    <p className="mt-0.5 text-amber-900">
                      Request nearby mobile EV roadside rescue technicians in seconds.
                    </p>
                    <Button size="sm" variant="secondary" className="mt-2" onClick={() => navigate('/ev-rescue')}>
                      Open EV Rescue SOS
                    </Button>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        );
    }
  };

  return (
    <DashboardLayout
      role="ev_owner"
      title="EV Owner Workspace"
      subtitle="Find nearby verified solar chargers, scan QR standees, manage bookings & EV profile"
      sectionLabel={currentNav.label}
      badges={{ notifications: data?.summary.unread_notifications ?? 0 }}
    >
      {feedback && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
        </div>
      )}
      {renderSection()}
      {(() => {
        const dashCharger = checkoutBooking
          ? data?.nearby_chargers.find((c) => c.id === checkoutBooking.charger_id)
          : undefined;
        const matchedChargerObj: EVCharger | null = dashCharger
          ? {
              id: dashCharger.id,
              host_id: checkoutBooking?.host_id || `host-${dashCharger.id.slice(-4)}`,
              host_name: checkoutBooking?.host_name || 'SolarConnect Verified Host',
              title: dashCharger.title,
              connector_type: dashCharger.connector_type as EVCharger['connector_type'],
              power_kw: dashCharger.power_kw,
              price_per_kwh_inr: dashCharger.price_per_kwh_inr,
              price_per_hour_inr: 20,
              city: dashCharger.city,
              locality: dashCharger.locality,
              full_address: null,
              latitude: dashCharger.latitude,
              longitude: dashCharger.longitude,
              amenities: ['Solar Powered'],
              availability_hours: '07:00 - 22:00',
              qr_token: dashCharger.qr_token,
              is_available: dashCharger.is_available,
              is_verified: true,
            }
          : null;
        return (
          <BookingPaymentGatewayModal
            booking={checkoutBooking}
            charger={matchedChargerObj}
            initialMode={checkoutMode}
            onClose={() => setCheckoutBooking(null)}
            onPaid={(_bookingId, receipt) => {
              setCheckoutBooking((prev) =>
                prev ? { ...prev, payment_status: 'paid' } : prev,
              );
              setFeedback(
                `Payment verified! Receipt ${receipt.receipt_number} (₹${receipt.amount_inr}).`,
              );
              void loadData();
            }}
          />
        );
      })()}
    </DashboardLayout>
  );
};
