import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { EVChargingPage } from '../pages/EVChargingPage';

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
});
