import { apiFetch } from './apiClient';
import type {
  ChargerBooking,
  ConnectorType,
  EVCharger,
  HostEarnings,
  PaymentOrder,
  PaymentReceipt,
} from '../types/ev';

export const FALLBACK_CHARGERS: EVCharger[] = [
  {
    id: 'demo-ch-1',
    host_id: 'demo-host-1',
    host_name: 'Meera Nair',
    title: 'Solar Carport Type-2 Fast AC',
    connector_type: 'Type 2',
    power_kw: 7.4,
    price_per_kwh_inr: 14,
    price_per_hour_inr: 20,
    city: 'Bengaluru',
    locality: 'Indiranagar 100ft Rd',
    full_address: null,
    latitude: 12.9784,
    longitude: 77.6408,
    amenities: ['Solar Powered', 'Covered Parking', 'CCTV'],
    availability_hours: '07:00 - 22:00',
    qr_token: 'SC-EV-IND001',
    is_available: true,
    is_verified: true,
  },
  {
    id: 'demo-ch-2',
    host_id: 'demo-host-1',
    host_name: 'Meera Nair',
    title: 'Koramangala Solar Villa CCS2 Hub',
    connector_type: 'CCS2',
    power_kw: 22,
    price_per_kwh_inr: 18.5,
    price_per_hour_inr: 40,
    city: 'Bengaluru',
    locality: 'Koramangala 4th Block',
    full_address: null,
    latitude: 12.9352,
    longitude: 77.6245,
    amenities: ['Solar Powered', 'Lounge Wi-Fi', '24/7 Access'],
    availability_hours: '06:00 - 23:30',
    qr_token: 'SC-EV-KOR002',
    is_available: true,
    is_verified: true,
  },
  {
    id: 'demo-ch-3',
    host_id: 'demo-host-1',
    host_name: 'Meera Nair',
    title: 'HSR Rooftop Bharat AC Point',
    connector_type: 'Bharat AC-001',
    power_kw: 3.3,
    price_per_kwh_inr: 11,
    price_per_hour_inr: 10,
    city: 'Bengaluru',
    locality: 'HSR Layout Sector 2',
    full_address: null,
    latitude: 12.9121,
    longitude: 77.6446,
    amenities: ['Solar Powered', 'Two-Wheeler Friendly'],
    availability_hours: '08:00 - 21:00',
    qr_token: 'SC-EV-HSR003',
    is_available: true,
    is_verified: true,
  },
];

export const evApi = {
  discoverChargers: (params?: {
    city?: string;
    connector_type?: string;
    min_kw?: number;
    available_only?: boolean;
  }) => {
    const query = new URLSearchParams();
    if (params?.city) query.set('city', params.city);
    if (params?.connector_type) query.set('connector_type', params.connector_type);
    if (params?.min_kw) query.set('min_kw', String(params.min_kw));
    if (params?.available_only) query.set('available_only', 'true');
    const qs = query.toString();
    return apiFetch<EVCharger[]>(`/ev-chargers${qs ? `?${qs}` : ''}`, { auth: false });
  },

  listMyChargers: () => apiFetch<EVCharger[]>('/ev-chargers/mine'),

  createCharger: (payload: {
    title: string;
    connector_type: ConnectorType;
    power_kw: number;
    price_per_kwh_inr: number;
    price_per_hour_inr: number;
    city: string;
    locality: string;
    full_address: string;
    latitude: number;
    longitude: number;
    amenities: string[];
    availability_hours: string;
  }) =>
    apiFetch<EVCharger>('/ev-chargers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCharger: (
    chargerId: string,
    payload: { is_available?: boolean; price_per_kwh_inr?: number },
  ) =>
    apiFetch<EVCharger>(`/ev-chargers/${chargerId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  lookupQr: (qrToken: string) =>
    apiFetch<EVCharger>(`/qr/lookup/${encodeURIComponent(qrToken)}`, { auth: false }),

  createBooking: (payload: {
    charger_id: string;
    booking_date: string;
    time_slot: string;
    duration_hours: number;
    estimated_kwh: number;
  }) =>
    apiFetch<ChargerBooking>('/charger-bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listBookings: (role?: 'driver' | 'host') =>
    apiFetch<ChargerBooking[]>(`/charger-bookings${role ? `?role=${role}` : ''}`),

  actOnBooking: (
    bookingId: string,
    payload: {
      action: 'confirm' | 'decline' | 'start_session' | 'complete_session' | 'cancel';
      actual_kwh_delivered?: number;
    },
  ) =>
    apiFetch<ChargerBooking>(`/charger-bookings/${bookingId}/action`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createPaymentOrder: (bookingId: string) =>
    apiFetch<PaymentOrder>('/payments/orders', {
      method: 'POST',
      body: JSON.stringify({ booking_id: bookingId }),
    }),

  verifyPayment: (payload: { order_id: string; payment_id: string; signature: string }) =>
    apiFetch<PaymentReceipt>('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getEarnings: () => apiFetch<HostEarnings>('/earnings'),

  requestPayout: (payload: { amount_inr: number; upi_or_bank: string }) =>
    apiFetch<{ id: string; amount_inr: number; upi_or_bank: string; status: string }>(
      '/earnings/payouts',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
};
