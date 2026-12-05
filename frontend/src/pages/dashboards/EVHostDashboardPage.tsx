import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CalendarCheck,
  CheckCircle2,
  IndianRupee,
  PlugZap,
  Plus,
  QrCode,
  Wallet,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Badge, Button, Card, StatCard } from '../../components/ui/Primitives';
import { evApi } from '../../services/evApi';
import type { ChargerBooking, ConnectorType, EVCharger, HostEarnings } from '../../types/ev';

export const EVHostDashboardPage: React.FC = () => {
  const [chargers, setChargers] = useState<EVCharger[]>([]);
  const [bookings, setBookings] = useState<ChargerBooking[]>([]);
  const [earnings, setEarnings] = useState<HostEarnings | null>(null);
  const [selectedQr, setSelectedQr] = useState<EVCharger | null>(null);
  const [kwhDrafts, setKwhDrafts] = useState<Record<string, string>>({});

  const [payoutAmount, setPayoutAmount] = useState('100');
  const [payoutAccount, setPayoutAccount] = useState('meera.nair@okaxis');

  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [connector, setConnector] = useState<ConnectorType>('Type 2');
  const [powerKw, setPowerKw] = useState(7.4);
  const [priceKwh, setPriceKwh] = useState(14);
  const [locality, setLocality] = useState('Indiranagar');
  const [fullAddress, setFullAddress] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadHostData = async () => {
    try {
      const [myCh, myBk, earn] = await Promise.all([
        evApi.listMyChargers(),
        evApi.listBookings('host'),
        evApi.getEarnings(),
      ]);
      setChargers(myCh);
      setBookings(myBk);
      setEarnings(earn);
    } catch {
      // Ignore if backend offline
    }
  };

  useEffect(() => {
    void loadHostData();
  }, []);

  const handleBookingAction = async (
    bookingId: string,
    action: 'confirm' | 'decline' | 'start_session' | 'complete_session',
  ) => {
    try {
      const kwh = Number(kwhDrafts[bookingId]);
      const updated = await evApi.actOnBooking(bookingId, {
        action,
        actual_kwh_delivered:
          action === 'complete_session' && kwh > 0 ? kwh : undefined,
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
        latitude: 12.9716,
        longitude: 77.5946,
        amenities: ['Solar Powered', 'CCTV'],
        availability_hours: '07:00 - 22:00',
      });
      setChargers((prev) => [created, ...prev]);
      setShowAddForm(false);
      setTitle('');
      setFullAddress('');
      setFeedback(`Added charger "${created.title}" with QR ${created.qr_token}.`);
    } catch {
      setFeedback('Could not create charger.');
    }
  };

  return (
    <DashboardLayout
      title="EV Charger Host Dashboard"
      subtitle="Manage listed private EV chargers, incoming bookings, active charging sessions, and earnings"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Listed Chargers"
          value={`${chargers.length}`}
          hint={`${chargers.filter((c) => c.is_available).length} online`}
          icon={<PlugZap className="h-5 w-5" />}
        />
        <StatCard
          label="Completed Sessions"
          value={`${earnings?.completed_sessions ?? 0}`}
          hint="Verified paid bookings"
          icon={<CalendarCheck className="h-5 w-5" />}
        />
        <StatCard
          label="Net Host Earnings"
          value={`₹${(earnings?.net_earnings_inr ?? 0).toLocaleString('en-IN')}`}
          hint={`After ₹${earnings?.platform_fees_inr ?? 0} platform fee`}
          icon={<IndianRupee className="h-5 w-5" />}
        />
        <StatCard
          label="Available Balance"
          value={`₹${(earnings?.available_balance_inr ?? 0).toLocaleString('en-IN')}`}
          hint="Ready for payout"
          icon={<Wallet className="h-5 w-5" />}
        />
      </div>

      {feedback && (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-2.5 text-sm font-medium text-forest-900">
          <CheckCircle2 className="h-4 w-4 text-forest-700" /> {feedback}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Incoming Bookings & Session Controls */}
        <Card className="lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-forest-950">
            Charging Bookings &amp; Session Queue
          </h2>
          {bookings.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No charging bookings received yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {bookings.map((b) => (
                <div key={b.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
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
                        Driver: <strong>{b.driver_name}</strong> • {b.booking_date} ({b.time_slot})
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Est. {b.estimated_kwh} kWh • Gross ₹{b.gross_amount_inr} •{' '}
                        <strong className="text-forest-900">Your Net: ₹{b.host_net_inr}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {b.status === 'pending' && (
                      <>
                        <Button size="sm" onClick={() => handleBookingAction(b.id, 'confirm')}>
                          Accept Booking
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleBookingAction(b.id, 'decline')}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                    {b.status === 'confirmed' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleBookingAction(b.id, 'start_session')}
                      >
                        Start Charging Session
                      </Button>
                    )}
                    {b.status === 'active' && (
                      <>
                        <input
                          type="number"
                          step={0.1}
                          placeholder={`${b.estimated_kwh} kWh`}
                          value={kwhDrafts[b.id] || ''}
                          onChange={(e) =>
                            setKwhDrafts((prev) => ({ ...prev, [b.id]: e.target.value }))
                          }
                          className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                        />
                        <Button
                          size="sm"
                          onClick={() => handleBookingAction(b.id, 'complete_session')}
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

        {/* Payouts + My Chargers */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <h2 className="font-display text-lg font-bold text-forest-950">Request Payout</h2>
            <form onSubmit={handleRequestPayout} className="mt-3 space-y-3">
              <input
                type="number"
                min={50}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                value={payoutAccount}
                onChange={(e) => setPayoutAccount(e.target.value)}
                placeholder="UPI ID or Bank Account"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <Button type="submit" className="w-full" disabled={(earnings?.available_balance_inr ?? 0) < 50}>
                Withdraw Available Balance
              </Button>
            </form>

            {earnings && earnings.payout_history.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3 text-xs">
                <p className="font-semibold text-slate-500">Recent Payout Requests</p>
                <div className="mt-2 space-y-1.5">
                  {earnings.payout_history.map((p) => (
                    <div key={p.id} className="flex justify-between">
                      <span>{p.upi_or_bank}</span>
                      <span className="font-bold text-forest-900">
                        ₹{p.amount_inr} ({p.status})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-forest-950">My Listed Chargers</h2>
              <Button size="sm" variant="secondary" onClick={() => setShowAddForm((p) => !p)}>
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>

            {showAddForm && (
              <form onSubmit={handleAddCharger} className="mt-3 space-y-2.5 rounded-xl bg-forest-50 p-3">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Charger Title"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={connector}
                    onChange={(e) => setConnector(e.target.value as ConnectorType)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="Type 2">Type 2</option>
                    <option value="CCS2">CCS2</option>
                    <option value="Bharat AC-001">Bharat AC-001</option>
                    <option value="16A Socket">16A Socket</option>
                  </select>
                  <input
                    type="number"
                    step={0.1}
                    value={powerKw}
                    onChange={(e) => setPowerKw(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={priceKwh}
                    onChange={(e) => setPriceKwh(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="Locality"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  required
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder="Full Street Address"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <Button type="submit" size="sm" className="w-full">
                  Publish Charger
                </Button>
              </form>
            )}

            <div className="mt-4 space-y-3">
              {chargers.map((ch) => (
                <div key={ch.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-forest-950">{ch.title}</p>
                      <p className="text-slate-500">
                        {ch.connector_type} • {ch.power_kw} kW • ₹{ch.price_per_kwh_inr}/kWh
                      </p>
                    </div>
                    <Badge tone={ch.is_available ? 'solar' : 'slate'}>
                      {ch.is_available ? 'Online' : 'Paused'}
                    </Badge>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleAvailability(ch)}
                    >
                      {ch.is_available ? 'Pause' : 'Go Online'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelectedQr(ch)}>
                      <QrCode className="h-3.5 w-3.5" /> Show QR
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {selectedQr && (
            <Card className="text-center">
              <h3 className="font-display text-base font-bold text-forest-950">
                Charger Check-In QR: {selectedQr.title}
              </h3>
              <div className="mt-3 inline-block rounded-2xl border border-slate-200 bg-white p-4">
                <QRCodeSVG value={selectedQr.qr_token} size={148} />
              </div>
              <p className="mt-2 font-mono text-xs font-bold text-forest-900">
                {selectedQr.qr_token}
              </p>
            </Card>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};
