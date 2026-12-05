import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  CalendarCheck,
  CheckCircle2,
  IndianRupee,
  LocateFixed,
  PlugZap,
  QrCode,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { useLiveLocation } from '../../hooks/useLiveLocation';
import { dashboardApi } from '../../services/dashboardApi';
import { evApi } from '../../services/evApi';
import type { ChargerBooking, ConnectorType, EVCharger, HostEarnings } from '../../types/ev';
import type { ChargerHostDashboardData } from '../../types/dashboard';
import { Badge, Button, Card, Input, Select, StatCard } from '../../components/ui/Primitives';
import {
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
} from '../../components/ui/DashboardStates';

export const EVHostDashboardPage: React.FC = () => {
  const { section = 'overview' } = useParams<{ section?: string }>();
  const [dash, setDash] = useState<ChargerHostDashboardData | null>(null);
  const [chargers, setChargers] = useState<EVCharger[]>([]);
  const [bookings, setBookings] = useState<ChargerBooking[]>([]);
  const [earnings, setEarnings] = useState<HostEarnings | null>(null);
  const [selectedQr, setSelectedQr] = useState<EVCharger | null>(null);
  const [kwhDrafts, setKwhDrafts] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [payoutAmount, setPayoutAmount] = useState('100');
  const [payoutAccount, setPayoutAccount] = useState('meera.nair@okaxis');

  const [title, setTitle] = useState('');
  const [connector, setConnector] = useState<ConnectorType>('Type 2');
  const [powerKw, setPowerKw] = useState(7.4);
  const [priceKwh, setPriceKwh] = useState(14);
  const [locality, setLocality] = useState('Indiranagar');
  const [fullAddress, setFullAddress] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const {
    coords: hostGps,
    locating: capturingGps,
    requestSingleFix: captureHostGps,
  } = useLiveLocation();

  const loadHostData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, myCh, myBk, earn] = await Promise.all([
        dashboardApi.getChargerHost(),
        evApi.listMyChargers().catch(() => []),
        evApi.listBookings('host').catch(() => []),
        evApi.getEarnings().catch(() => null),
      ]);
      setDash(d);
      setChargers(myCh);
      setBookings(myBk);
      if (earn) setEarnings(earn);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Charger Host workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHostData();
  }, []);

  const config = ROLE_WORKSPACE_CONFIGS.ev_host;
  const currentNav = config.navItems.find((i) => i.slug === section) || config.navItems[0];

  const handleBookingAction = async (
    bookingId: string,
    action: 'confirm' | 'decline' | 'start_session' | 'complete_session',
  ) => {
    try {
      const kwh = Number(kwhDrafts[bookingId]);
      const updated = await evApi.actOnBooking(bookingId, {
        action,
        actual_kwh_delivered: action === 'complete_session' && kwh > 0 ? kwh : undefined,
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setFeedback(`Booking updated to "${updated.status}".`);
      void evApi.getEarnings().then(setEarnings);
    } catch {
      setFeedback('Could not update booking.');
    }
  };

  const handleToggleAvailability = async (ch: EVCharger) => {
    try {
      const updated = await evApi.updateCharger(ch.id, { is_available: !ch.is_available });
      setChargers((prev) => prev.map((item) => (item.id === ch.id ? updated : item)));
    } catch {
      setFeedback('Could not update charger status.');
    }
  };

  const handleUpdatePricing = async (ch: EVCharger) => {
    const nextPrice = Number(priceDrafts[ch.id] || ch.price_per_kwh_inr);
    try {
      const updated = await evApi.updateCharger(ch.id, { price_per_kwh_inr: nextPrice });
      setChargers((prev) => prev.map((item) => (item.id === ch.id ? updated : item)));
      setFeedback(`Updated "${ch.title}" tariff to ₹${nextPrice}/kWh.`);
    } catch {
      setFeedback('Could not update charger tariff.');
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await evApi.requestPayout({
        amount_inr: Number(payoutAmount),
        upi_or_bank: payoutAccount,
      });
      setFeedback(`Payout request of ₹${payoutAmount} submitted.`);
      void loadHostData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Payout request failed.');
    }
  };

  const handleAddCharger = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await evApi.createCharger({
        title,
        connector_type: connector,
        power_kw: powerKw,
        price_per_kwh_inr: priceKwh,
        price_per_hour_inr: 20,
        city: 'Bengaluru',
        locality,
        full_address: fullAddress,
        latitude: hostGps?.lat ?? 12.9716,
        longitude: hostGps?.lng ?? 77.5946,
        amenities: ['Solar Powered', 'CCTV'],
        availability_hours: '07:00 - 22:00',
      });
      setChargers((prev) => [created, ...prev]);
      setTitle('');
      setFullAddress('');
      setFeedback(`Added charger "${created.title}" with QR ${created.qr_token}.`);
    } catch {
      setFeedback('Could not create charger.');
    }
  };

  const renderSection = () => {
    if (loading) return <DashboardSkeleton />;
    if (error || !dash) {
      return <DashboardErrorState message={error || 'Unable to load host data.'} onRetry={loadHostData} />;
    }

    const s = dash.summary;

    switch (section) {
      case 'register-new-charger':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">Register New EV Charger</h2>
            <form onSubmit={handleAddCharger} className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <Input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Charger Title (e.g., HSR Solar Porch)"
              />
              <Select
                value={connector}
                onChange={(e) => setConnector(e.target.value as ConnectorType)}
              >
                {['Type 2', 'CCS2', 'CHAdeMO', 'Bharat AC-001'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
              <Input
                type="number"
                step="0.1"
                value={powerKw}
                onChange={(e) => setPowerKw(Number(e.target.value))}
                placeholder="Power kW"
                className="font-mono tabular-metric"
              />
              <Input
                type="number"
                value={priceKwh}
                onChange={(e) => setPriceKwh(Number(e.target.value))}
                placeholder="₹/kWh"
                className="font-mono tabular-metric"
              />
              <Input
                type="text"
                required
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="Locality"
              />
              <Input
                type="text"
                required
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="Exact Street Address (masked until booking confirm)"
              />
              <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
                <Button type="button" size="sm" variant="outline" onClick={captureHostGps}>
                  <LocateFixed className="h-3.5 w-3.5" />
                  {capturingGps
                    ? 'Reading Live GPS...'
                    : hostGps
                      ? `Pinned GPS: ${hostGps.lat}, ${hostGps.lng}`
                      : 'Pin Charger via Live GPS'}
                </Button>
                <Button type="submit" size="sm">
                  Submit Charger for Verification
                </Button>
              </div>
            </form>
          </Card>
        );

      case 'my-charging-stations':
      case 'verification-status':
      case 'charger-availability':
      case 'pricing-management':
      case 'qr-code-management':
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
            {chargers.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title="No chargers registered yet"
                  description="List your solar-powered home or commercial EV charger to earn per kWh."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {chargers.map((ch) => (
                  <div key={ch.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                    <div>
                      <p className="font-bold text-forest-950">{ch.title}</p>
                      <p className="text-slate-500">
                        {ch.connector_type} • {ch.power_kw} kW • ₹{ch.price_per_kwh_inr}/kWh • QR: <code>{ch.qr_token}</code>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={ch.is_verified ? 'forest' : 'amber'}>
                        {ch.is_verified ? 'Verified' : 'Pending Review'}
                      </Badge>
                      <input
                        type="number"
                        value={priceDrafts[ch.id] ?? String(ch.price_per_kwh_inr)}
                        onChange={(e) =>
                          setPriceDrafts((prev) => ({ ...prev, [ch.id]: e.target.value }))
                        }
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1"
                      />
                      <Button size="sm" variant="outline" onClick={() => handleUpdatePricing(ch)}>
                        Save ₹/kWh
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleToggleAvailability(ch)}>
                        {ch.is_available ? 'Online' : 'Offline'}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setSelectedQr(ch)}>
                        <QrCode className="h-3.5 w-3.5" /> QR
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {selectedQr && (
              <div className="mt-5 flex flex-col items-center rounded-xl bg-forest-50 p-4">
                <QRCodeSVG value={`https://solarconnect.in/qr/${selectedQr.qr_token}`} size={136} />
                <p className="mt-2 font-mono text-xs font-bold text-forest-950">
                  {selectedQr.qr_token}
                </p>
              </div>
            )}
          </Card>
        );

      case 'booking-requests':
      case 'active-sessions':
      case 'booking-history': {
        const filtered =
          section === 'booking-requests'
            ? bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed')
            : section === 'active-sessions'
              ? bookings.filter((b) => b.status === 'active')
              : bookings.filter((b) => b.status === 'completed' || b.status === 'cancelled');
        return (
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">{currentNav.label}</h2>
            {filtered.length === 0 ? (
              <div className="mt-4">
                <DashboardEmptyState
                  title={`No ${currentNav.label.toLowerCase()}`}
                  description="Booking actions and meter completion controls appear here."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {filtered.map((bk) => (
                  <div key={bk.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-forest-950">{bk.charger_title}</p>
                        <p className="text-slate-500">
                          Driver: {bk.driver_name} • {bk.booking_date} ({bk.time_slot}) • ₹
                          {bk.host_net_inr} net
                        </p>
                      </div>
                      <Badge tone={bk.payment_status === 'paid' ? 'solar' : 'amber'}>
                        {bk.status} • {bk.payment_status}
                      </Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {bk.status === 'pending' && (
                        <>
                          <Button size="sm" onClick={() => handleBookingAction(bk.id, 'confirm')}>
                            Confirm
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleBookingAction(bk.id, 'decline')}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                      {bk.status === 'confirmed' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleBookingAction(bk.id, 'start_session')}
                        >
                          Start Session
                        </Button>
                      )}
                      {bk.status === 'active' && (
                        <>
                          <Input
                            type="number"
                            placeholder="kWh"
                            value={kwhDrafts[bk.id] || ''}
                            onChange={(e) =>
                              setKwhDrafts((prev) => ({ ...prev, [bk.id]: e.target.value }))
                            }
                            className="h-8 w-20 px-2 py-1 font-mono text-xs tabular-metric"
                          />
                          <Button
                            size="sm"
                            onClick={() => handleBookingAction(bk.id, 'complete_session')}
                          >
                            Complete Session
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      }

      case 'earnings-dashboard':
      case 'payout-management':
      case 'analytics':
      case 'customer-reviews':
        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <h2 className="font-display text-lg font-bold text-forest-950">
                Host Earnings Analytics
              </h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dash.earnings_series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="net_inr" stroke="#0d3b2e" fill="#a3e635" fillOpacity={0.45} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="lg:col-span-5">
              <h2 className="font-display text-lg font-bold text-forest-950">Request Payout</h2>
              <p className="mt-1 text-xs text-slate-600">
                Available:{' '}
                <span className="font-mono font-semibold tabular-metric">
                  ₹{(earnings?.available_balance_inr ?? s.available_balance_inr).toLocaleString('en-IN')}
                </span>
              </p>
              <form onSubmit={handleRequestPayout} className="mt-4 space-y-3 text-xs">
                <Input
                  type="number"
                  min={10}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  className="font-mono tabular-metric"
                />
                <Input
                  type="text"
                  required
                  value={payoutAccount}
                  onChange={(e) => setPayoutAccount(e.target.value)}
                  placeholder="UPI ID or Bank"
                />
                <Button type="submit" size="sm">
                  Submit Payout Request
                </Button>
              </form>
            </Card>
          </div>
        );

      case 'support':
        return <WorkspaceSupportSection roleScope="ev_host" />;

      case 'settings':
        return <WorkspaceSettingsSection />;

      default:
        return (
          <div className="space-y-6">
            <QuickActionPanel actions={config.quickActions} />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Listed Chargers"
                value={`${s.total_chargers}`}
                hint={`${s.online_chargers} online • ${s.verified_chargers} verified`}
                icon={<PlugZap className="h-5 w-5" />}
              />
              <StatCard
                label="Completed Sessions"
                value={`${earnings?.completed_sessions ?? s.completed_sessions}`}
                hint={`${s.pending_bookings} pending • ${s.active_sessions} live`}
                icon={<CalendarCheck className="h-5 w-5" />}
              />
              <StatCard
                label="Net Host Earnings"
                value={`₹${(earnings?.net_earnings_inr ?? s.net_earnings_inr).toLocaleString('en-IN')}`}
                hint={`After ₹${earnings?.platform_fees_inr ?? 0} platform fee`}
                icon={<IndianRupee className="h-5 w-5" />}
              />
              <StatCard
                label="Available Balance"
                value={`₹${(earnings?.available_balance_inr ?? s.available_balance_inr).toLocaleString('en-IN')}`}
                hint="Ready for payout"
                icon={<Wallet className="h-5 w-5" />}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <h2 className="font-display text-lg font-bold text-forest-950">Incoming Bookings</h2>
                {bookings.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No EV charging bookings received yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {bookings.slice(0, 5).map((bk) => (
                      <div key={bk.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs">
                        <div>
                          <p className="font-bold text-forest-950">{bk.charger_title}</p>
                          <p className="text-slate-500">
                            {bk.driver_name} • {bk.booking_date} ({bk.time_slot}) • ₹{bk.host_net_inr}
                          </p>
                        </div>
                        <Badge tone={bk.payment_status === 'paid' ? 'solar' : 'amber'}>{bk.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="lg:col-span-5">
                <h2 className="font-display text-lg font-bold text-forest-950">Revenue Trend</h2>
                <div className="mt-4 h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dash.earnings_series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="net_inr" stroke="#0d3b2e" fill="#a3e635" fillOpacity={0.45} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </div>
        );
    }
  };

  return (
    <DashboardLayout
      role="ev_host"
      title="EV Charger Host Dashboard"
      subtitle="Manage charging stations, QR codes, live sessions, and net host payouts"
      sectionLabel={currentNav.label}
      badges={{ bookings: bookings.filter((b) => b.status === 'pending').length }}
    >
      {feedback && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
        </div>
      )}
      {renderSection()}
    </DashboardLayout>
  );
};
