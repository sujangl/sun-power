import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Camera,
  CheckCircle2,
  Copy,
  CreditCard,
  Landmark,
  Navigation,
  QrCode,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { evApi } from '../../services/evApi';
import type { ChargerBooking, EVCharger, PaymentOrder, PaymentReceipt } from '../../types/ev';
import { buildHostPaymentAccount } from '../../utils/evPaymentAccount';
import { Badge, Button, Card, Input, Select } from '../ui/Primitives';
import { QrCameraScanner } from './QrCameraScanner';

export type CheckoutFlowMode = 'gateway' | 'scan_qr' | 'show_qr';

interface BookingPaymentGatewayModalProps {
  booking: ChargerBooking | null;
  charger?: EVCharger | null;
  initialMode?: CheckoutFlowMode;
  navigateUrl?: string | null;
  onClose: () => void;
  onPaid: (bookingId: string, receipt: PaymentReceipt) => void;
}

export const BookingPaymentGatewayModal: React.FC<BookingPaymentGatewayModalProps> = ({
  booking,
  charger,
  initialMode = 'gateway',
  navigateUrl,
  onClose,
  onPaid,
}) => {
  const [flowMode, setFlowMode] = useState<CheckoutFlowMode>(initialMode);
  const [gatewayRail, setGatewayRail] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const [upiId, setUpiId] = useState('evdriver@okaxis');
  const [cardNumber, setCardNumber] = useState('4532 8910 3412 8842');
  const [cardExpiry, setCardExpiry] = useState('09/29');
  const [cardCvv, setCardCvv] = useState('842');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');

  const [scannedQrToken, setScannedQrToken] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  useEffect(() => {
    setFlowMode(initialMode);
  }, [initialMode, booking?.id]);

  useEffect(() => {
    setReceipt(null);
    setError(null);
    setOrder(null);
    setScannedQrToken(null);
    setCopiedUpi(false);

    if (!booking || booking.payment_status === 'paid') return;

    let cancelled = false;
    evApi
      .createPaymentOrder(booking.id)
      .then((created) => {
        if (!cancelled) setOrder(created);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to initialize payment order.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [booking?.id, booking?.payment_status]);

  if (!booking) return null;

  const hostAccount = buildHostPaymentAccount(
    charger ?? {
      host_id: booking.host_id,
      host_name: booking.host_name,
      qr_token: `SC-EV-${booking.charger_id.slice(-6).toUpperCase()}`,
      locality: booking.locality,
      city: 'Bengaluru',
    },
  );
  const expectedStationToken =
    charger?.qr_token || `SC-EV-${booking.charger_id.slice(-6).toUpperCase()}`;

  const handleCompletePayment = async () => {
    setProcessing(true);
    setError(null);
    try {
      const activeOrder = order ?? (await evApi.createPaymentOrder(booking.id));
      setOrder(activeOrder);
      const verified = await evApi.verifyPayment({
        order_id: activeOrder.order_id,
        payment_id: activeOrder.sandbox_payment_id,
        signature: activeOrder.sandbox_signature,
      });
      setReceipt(verified);
      onPaid(booking.id, verified);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not verify gateway transaction right now.',
      );
    } finally {
      setProcessing(false);
    }
  };

  const isAlreadyPaid = booking.payment_status === 'paid' && !receipt;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          className="w-full max-w-xl"
        >
          <Card className="w-full shadow-elevated">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="solar">SolarConnect Pay Gateway</Badge>
                  {receipt || isAlreadyPaid ? (
                    <Badge tone="forest">Paid &amp; Verified</Badge>
                  ) : (
                    <Badge tone="rose">Payment Pending</Badge>
                  )}
                </div>
                <h2 className="mt-2 font-display text-xl font-bold text-forest-950">
                  {receipt
                    ? 'Slot Confirmed & Payment Verified'
                    : isAlreadyPaid
                      ? 'Verified Booking QR Pass'
                      : 'Complete Slot Payment or Scan / Show QR'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {booking.charger_title} • {booking.booking_date} ({booking.time_slot})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close payment checkout"
                onClick={onClose}
                className="rounded-lg p-1 text-slate-400 hover:bg-forest-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isAlreadyPaid ? (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#FFC857]/40 bg-forest-50/70 p-4 text-xs">
                  <div className="rounded-xl bg-white p-2.5 shadow-sm">
                    <QRCodeSVG
                      value={`SOLARCONNECT-PASS:${booking.id}:${booking.charger_id}:${booking.gross_amount_inr}`}
                      size={110}
                    />
                  </div>
                  <div className="min-w-[200px] flex-1 space-y-1">
                    <Badge tone="solar">Show This QR at Charger Station</Badge>
                    <p className="pt-1 font-bold text-forest-950">{booking.charger_title}</p>
                    <p className="text-slate-600">
                      Amount Paid:{' '}
                      <strong className="font-mono tabular-metric">
                        ₹{booking.gross_amount_inr}
                      </strong>{' '}
                      to <span className="font-mono">{hostAccount.upiId}</span>
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      Booking ID: {booking.id.slice(0, 12)}...
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  {navigateUrl ? (
                    <a
                      href={navigateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFC857] px-4 py-2 text-xs font-bold text-[#0B0D11] transition hover:brightness-95"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Navigate on Google Maps
                    </a>
                  ) : (
                    <span />
                  )}
                  <Button onClick={onClose}>Done</Button>
                </div>
              </div>
            ) : receipt ? (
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
                        {receipt.receipt_number}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Amount Paid</p>
                      <p className="font-mono font-bold tabular-metric text-forest-950">
                        ₹{receipt.amount_inr}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Order ID</p>
                      <p className="font-mono text-[11px] text-slate-600">{receipt.order_id}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Credited Account</p>
                      <p className="font-mono text-[11px] text-forest-900">{hostAccount.upiId}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-xl border border-slate-200 p-3 text-xs">
                  <div className="rounded-lg bg-white p-1.5">
                    <QRCodeSVG
                      value={`SOLARCONNECT-PASS:${booking.id}:${receipt.receipt_number}`}
                      size={74}
                    />
                  </div>
                  <div>
                    <p className="font-bold text-forest-950">Your Confirmed Check-In QR Pass</p>
                    <p className="mt-0.5 text-slate-500">
                      Show this QR at {booking.charger_title} to unlock charging power.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap justify-between gap-2">
                  {navigateUrl ? (
                    <a
                      href={navigateUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFC857] px-4 py-2 text-xs font-bold text-[#0B0D11] transition hover:brightness-95"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Navigate on Google Maps
                    </a>
                  ) : (
                    <span />
                  )}
                  <Button onClick={onClose}>Done</Button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between rounded-xl bg-forest-50 p-3.5 text-xs">
                  <div>
                    <p className="font-semibold text-forest-950">Amount Due (Unpaid Hold)</p>
                    <p className="text-[11px] text-slate-500">
                      {booking.estimated_kwh} kWh • {booking.duration_hours} hrs •{' '}
                      {order ? `Order ${order.order_id}` : 'Creating payment order...'}
                    </p>
                  </div>
                  <span className="font-mono text-2xl font-bold tabular-metric text-forest-950">
                    ₹{booking.gross_amount_inr}
                  </span>
                </div>

                {/* Beneficiary Host Account */}
                <div className="rounded-xl border border-[#FFC857]/35 bg-forest-50/60 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold text-forest-950">
                      <Landmark className="h-3.5 w-3.5 text-[#FFC857]" /> Payee Host Account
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
                    Acct: {hostAccount.settlementAccountNo} ({hostAccount.bankName})
                  </p>
                </div>

                {/* Top 3 Payment Mode Chooser: Payment Gateway | Scan QR | Show Our QR */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setFlowMode('gateway')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 font-semibold transition ${
                      flowMode === 'gateway'
                        ? 'border-[#FFC857] bg-[#FFC857] text-[#0B0D11]'
                        : 'border-slate-200 text-slate-600 hover:bg-forest-50'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" /> Pay Gateway
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlowMode('scan_qr')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 font-semibold transition ${
                      flowMode === 'scan_qr'
                        ? 'border-[#FFC857] bg-[#FFC857] text-[#0B0D11]'
                        : 'border-slate-200 text-slate-600 hover:bg-forest-50'
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" /> Scan QR to Pay
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlowMode('show_qr')}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 font-semibold transition ${
                      flowMode === 'show_qr'
                        ? 'border-[#FFC857] bg-[#FFC857] text-[#0B0D11]'
                        : 'border-slate-200 text-slate-600 hover:bg-forest-50'
                    }`}
                  >
                    <QrCode className="h-3.5 w-3.5" /> Show Our QR
                  </button>
                </div>

                {flowMode === 'gateway' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleCompletePayment();
                    }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {[
                        {
                          id: 'upi' as const,
                          label: 'UPI ID',
                          icon: <Smartphone className="h-3.5 w-3.5" />,
                        },
                        {
                          id: 'card' as const,
                          label: 'Card',
                          icon: <CreditCard className="h-3.5 w-3.5" />,
                        },
                        {
                          id: 'netbanking' as const,
                          label: 'NetBanking',
                          icon: <Building2 className="h-3.5 w-3.5" />,
                        },
                      ].map((rail) => (
                        <button
                          key={rail.id}
                          type="button"
                          onClick={() => setGatewayRail(rail.id)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                            gatewayRail === rail.id
                              ? 'border-forest-900 bg-forest-900 text-white'
                              : 'border-slate-200 text-slate-600 hover:bg-forest-50'
                          }`}
                        >
                          {rail.icon} {rail.label}
                        </button>
                      ))}
                    </div>

                    {gatewayRail === 'upi' && (
                      <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 text-xs">
                        <label className="block font-semibold text-slate-700">
                          Your UPI ID (GPay / PhonePe / Paytm)
                        </label>
                        <Input
                          type="text"
                          required
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="username@okaxis"
                          className="font-mono text-xs"
                        />
                      </div>
                    )}

                    {gatewayRail === 'card' && (
                      <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-700">Card Number</label>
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

                    {gatewayRail === 'netbanking' && (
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

                    {error && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                        {error}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <span className="flex items-center gap-1 text-[11px] text-slate-500">
                        <ShieldCheck className="h-3.5 w-3.5 text-forest-700" /> Sandbox checkout
                      </span>
                      <div className="flex gap-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                          Pay Later
                        </Button>
                        <Button type="submit" disabled={processing}>
                          <CreditCard className="h-3.5 w-3.5" />
                          {processing
                            ? 'Verifying Payment...'
                            : `Authorize & Pay ₹${booking.gross_amount_inr}`}
                        </Button>
                      </div>
                    </div>
                  </form>
                )}

                {flowMode === 'scan_qr' && (
                  <div className="space-y-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                    <p className="font-semibold text-forest-950">
                      Scan Charger Standee QR (or Upload QR Screenshot) to Pay Host
                    </p>
                    <QrCameraScanner
                      onDecoded={(token) => {
                        setScannedQrToken(token);
                      }}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-forest-50 px-3 py-2">
                      {scannedQrToken ? (
                        <span className="font-semibold text-forest-950">
                          Scanned QR: <code className="font-mono text-[#FFC857]">{scannedQrToken}</code> →{' '}
                          {hostAccount.upiId}
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          Waiting for QR scan (Station QR: <code className="font-mono">{expectedStationToken}</code>)
                        </span>
                      )}
                      {!scannedQrToken && (
                        <button
                          type="button"
                          onClick={() => setScannedQrToken(expectedStationToken)}
                          className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold text-forest-900 hover:bg-white"
                        >
                          Use Station QR
                        </button>
                      )}
                    </div>

                    {error && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                        {error}
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={onClose}>
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        disabled={!scannedQrToken || processing}
                        onClick={() => void handleCompletePayment()}
                      >
                        {processing
                          ? 'Verifying Scanned QR Payment...'
                          : scannedQrToken
                            ? `Confirm Scanned QR Pay (₹${booking.gross_amount_inr})`
                            : 'Scan QR First to Pay'}
                      </Button>
                    </div>
                  </div>
                )}

                {flowMode === 'show_qr' && (
                  <div className="space-y-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-forest-50/50 p-3 text-center">
                        <p className="font-bold text-forest-950">1. Show Your Payment QR</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Let charger host scan this QR to bill your booking
                        </p>
                        <div className="mt-2 rounded-lg bg-white p-2 shadow-sm">
                          <QRCodeSVG
                            value={`SOLARCONNECT-DRIVER-PAY:${booking.id}:${order?.order_id || 'PENDING'}:${booking.gross_amount_inr}`}
                            size={104}
                          />
                        </div>
                        <span className="mt-1.5 font-mono text-[10px] text-slate-500">
                          Booking {booking.id.slice(0, 10)}
                        </span>
                      </div>

                      <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-forest-50/50 p-3 text-center">
                        <p className="font-bold text-forest-950">2. Scan Host UPI QR</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Scan with GPay / PhonePe / Paytm
                        </p>
                        <div className="mt-2 rounded-lg bg-white p-2 shadow-sm">
                          <QRCodeSVG
                            value={hostAccount.buildUpiUri(booking.gross_amount_inr, booking.id)}
                            size={104}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(hostAccount.upiId);
                            setCopiedUpi(true);
                          }}
                          className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] text-[#FFC857] hover:underline"
                        >
                          <Copy className="h-2.5 w-2.5" />
                          {copiedUpi ? 'Copied UPI ID' : hostAccount.upiId}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                        {error}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Button type="button" variant="outline" onClick={onClose}>
                        Pay Later
                      </Button>
                      <Button
                        type="button"
                        disabled={processing}
                        onClick={() => void handleCompletePayment()}
                      >
                        {processing
                          ? 'Verifying Payment...'
                          : `I Completed QR Payment — Confirm ₹${booking.gross_amount_inr}`}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
