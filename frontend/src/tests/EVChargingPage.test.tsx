import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { EVChargingPage } from '../pages/EVChargingPage';
import { BookingPaymentGatewayModal } from '../components/ev/BookingPaymentGatewayModal';
import { FALLBACK_CHARGERS } from '../services/evApi';
import { extractQrTokenFromScan } from '../utils/evPaymentAccount';
import { estimateDriveMinutes, haversineKm } from '../utils/location';

describe('EVChargingPage', () => {
  it('renders EV charger marketplace, filters by connector, and opens booking modal', () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter>
            <EVChargingPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: /EV Charging Marketplace/i })).toBeInTheDocument();
    expect(screen.getByText(/Solar Carport Type-2 Fast AC/i)).toBeInTheDocument();
    expect(screen.getByText(/Koramangala Solar Villa CCS2 Hub/i)).toBeInTheDocument();

    const connectorSelect = screen.getByDisplayValue(/All Connector Types/i);
    fireEvent.change(connectorSelect, { target: { value: 'CCS2' } });
    expect(screen.getByText(/Koramangala Solar Villa CCS2 Hub/i)).toBeInTheDocument();
    expect(screen.queryByText(/Solar Carport Type-2 Fast AC/i)).not.toBeInTheDocument();

    const navLinks = screen.getAllByRole('link', { name: /Navigate/i });
    expect(navLinks.length).toBeGreaterThan(0);
    expect(navLinks[0]).toHaveAttribute(
      'href',
      expect.stringContaining('https://www.google.com/maps/dir/'),
    );

    fireEvent.click(screen.getByRole('button', { name: /Book & Pay/i }));
    expect(screen.getByText(/Reserve Koramangala Solar Villa CCS2 Hub/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Navigate via Google Maps/i })).toHaveAttribute(
      'href',
      expect.stringContaining('12.9352%2C77.6245'),
    );
  });

  it('reveals host settlement account and payment gateway when scanning a station QR', async () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter>
            <EVChargingPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Scan \/ Enter QR/i }));
    expect(screen.getByText(/Charger QR Check-In & Pay Account/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Scan & Fetch Account/i }));
    await waitFor(() => {
      expect(screen.getByText(/Verified Host Account Details/i)).toBeInTheDocument();
      expect(screen.getByText(/meera\.nair\.ind001@solarconnect\.upi/i)).toBeInTheDocument();
      expect(screen.getByText(/SOLR0005601/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Proceed to Payment Gateway/i })).toBeInTheDocument();
    });
  });

  it('mounts video stream properly when starting live camera scanner and parses UPI QR URIs', async () => {
    expect(
      extractQrTokenFromScan('upi://pay?pa=meera@solarconnect.upi&tn=SC-EV-IND001&am=194.00'),
    ).toBe('SC-EV-IND001');

    const stopTrack = vi.fn();
    const mockStream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;
    const getUserMedia = vi.fn().mockResolvedValue(mockStream);
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia },
      configurable: true,
    });
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);

    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter>
            <EVChargingPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Scan \/ Enter QR/i }));
    expect(screen.getByText(/Scan QR Image/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Use Camera Scanner/i }));
    await waitFor(() => {
      expect(getUserMedia).toHaveBeenCalled();
      expect(screen.getByRole('button', { name: /Stop Camera/i })).toBeInTheDocument();
    });

    const videoEl = document.querySelector('video') as HTMLVideoElement;
    expect(videoEl).toBeTruthy();
    expect(videoEl.srcObject).toBe(mockStream);

    fireEvent.click(screen.getByRole('button', { name: /Stop Camera/i }));
    expect(stopTrack).toHaveBeenCalled();
  });

  it('keeps unpaid bookings pending and asks for Pay Gateway, Scan QR, or Show Our QR', () => {
    const unpaidBooking = {
      id: 'bk-unpaid-1',
      charger_id: FALLBACK_CHARGERS[0].id,
      charger_title: FALLBACK_CHARGERS[0].title,
      connector_type: 'Type 2',
      locality: FALLBACK_CHARGERS[0].locality,
      revealed_address: null,
      driver_id: 'drv-1',
      driver_name: 'Demo Driver',
      host_id: FALLBACK_CHARGERS[0].host_id,
      host_name: FALLBACK_CHARGERS[0].host_name,
      booking_date: '2026-12-18',
      time_slot: '10:00 - 12:00',
      duration_hours: 2,
      estimated_kwh: 12,
      gross_amount_inr: 208,
      platform_fee_inr: 20.8,
      host_net_inr: 187.2,
      payment_status: 'unpaid' as const,
      status: 'pending' as const,
      actual_kwh_delivered: null,
      created_at: '2026-12-06T00:00:00Z',
    };

    render(
      <BookingPaymentGatewayModal
        booking={unpaidBooking}
        charger={FALLBACK_CHARGERS[0]}
        onClose={vi.fn()}
        onPaid={vi.fn()}
      />,
    );

    expect(screen.getByText(/Payment Pending/i)).toBeInTheDocument();
    expect(screen.queryByText(/Slot Confirmed & Payment Verified/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pay Gateway/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Scan QR to Pay/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Show Our QR/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Scan QR to Pay/i }));
    expect(screen.getByText(/Waiting for QR scan/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show Our QR/i }));
    expect(screen.getByText(/1\. Show Your Payment QR/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Scan Host UPI QR/i)).toBeInTheDocument();
  });

  it('tracks real-time location via watchPosition and updates live charger distances', async () => {
    const dist = haversineKm(12.9784, 77.6408, 12.9352, 77.6245);
    expect(dist).toBeGreaterThan(4);
    expect(estimateDriveMinutes(dist)).toBeGreaterThanOrEqual(8);

    const clearWatch = vi.fn();
    const watchPosition = vi.fn((onSuccess: PositionCallback) => {
      onSuccess({
        coords: {
          latitude: 12.9784,
          longitude: 77.6408,
          accuracy: 12,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: 8,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      } as GeolocationPosition);
      return 42;
    });
    Object.defineProperty(navigator, 'geolocation', {
      value: { watchPosition, clearWatch, getCurrentPosition: vi.fn() },
      configurable: true,
    });

    const client = new QueryClient();
    const { unmount } = render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter>
            <EVChargingPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Start Live GPS Tracking/i }));
    await waitFor(() => {
      expect(watchPosition).toHaveBeenCalled();
      expect(screen.getByText(/Live GPS: 12\.9784, 77\.6408/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/km \(~\d+m drive\)/i).length).toBeGreaterThan(0);

    unmount();
    expect(clearWatch).toHaveBeenCalledWith(42);
  });
});
