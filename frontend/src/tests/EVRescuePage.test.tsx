import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { EVRescuePage } from '../pages/EVRescuePage';
import { authApi } from '../services/authApi';
import { tokenStore } from '../services/apiClient';
import { rescueApi } from '../services/rescueApi';

describe('EVRescuePage', () => {
  it('renders emergency SOS hero, 4-step wizard, hazard alert, and 7 service categories', async () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter>
            <EVRescuePage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('heading', { name: /Need Help With Your EV\?/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /REQUEST EMERGENCY HELP/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Battery Assistance/i)).toBeInTheDocument();
    expect(screen.getByText(/Towing Assistance/i)).toBeInTheDocument();

    // Clicking Find Nearby Service Agents renders multiple nearby demo contacts within 1-2 km and Google Maps route links
    fireEvent.click(screen.getByRole('button', { name: /Find Nearby Service Agents/i }));
    expect(await screen.findByText(/\+91-98450-11007/i)).toBeInTheDocument();
    expect(screen.getByText(/\+91-98450-33021/i)).toBeInTheDocument();
    expect(screen.getByText(/\+91-98450-55042/i)).toBeInTheDocument();
    expect(screen.getAllByText(/\+91-98450-/i).length).toBeGreaterThanOrEqual(5);
    expect(screen.getAllByText(/Navigate on Google Maps/i).length).toBeGreaterThanOrEqual(5);

    // Advance from Step 1 (Vehicle) to Step 2 (Problem & Safety Hazard)
    fireEvent.click(screen.getByRole('button', { name: /Next: Problem Details/i }));
    fireEvent.click(screen.getByRole('button', { name: /Smoke or overheating/i }));
    expect(
      screen.getByText(/High-Voltage \/ Thermal Safety Alert/i),
    ).toBeInTheDocument();

    // Advance to Step 3 (Location & Consent)
    fireEvent.click(screen.getByRole('button', { name: /Next: Share Location/i }));
    expect(
      screen.getByText(/Estimated Rescue Fee/i),
    ).toBeInTheDocument();
  });

  it('displays nearby service agents directly inside Step 4 while searching', async () => {
    vi.spyOn(tokenStore, 'getAccess').mockReturnValue('test-token');
    vi.spyOn(authApi, 'getMe').mockResolvedValue({
      id: 'cust-1',
      email: 'customer@solarconnect.in',
      full_name: 'Aarav Sharma',
      phone: '+91-99000-00001',
      city: 'Bengaluru',
      state: 'Karnataka',
      primary_role: 'customer',
      roles: ['customer'],
      is_active: true,
      is_verified: true,
      created_at: '2026-12-05T13:00:00Z',
    });
    vi.spyOn(rescueApi, 'listMyRequests').mockResolvedValue([
      {
        id: 'req-searching-1',
        customer_id: 'cust-1',
        customer_name: 'Aarav Sharma',
        category_slug: 'battery-assistance',
        vehicle_type: 'Electric Scooter',
        vehicle_brand: 'Ather',
        vehicle_model: '450X',
        registration_number: null,
        battery_pct: 12,
        symptoms: ['Zero range / BMS cutoff'],
        description: 'Battery drained on road',
        media_urls: [],
        latitude: 12.9784,
        longitude: 77.6408,
        location_accuracy_m: 10,
        address: '100 Feet Road, Indiranagar, Bengaluru',
        landmark: 'Near Metro',
        location_notes: null,
        search_radius_km: 15,
        estimated_fee_inr: 398,
        hazard_flagged: false,
        status: 'searching',
        assigned_agent_id: null,
        assigned_agent: null,
        dispatched_agents_count: 5,
        created_at: '2026-12-05T13:30:00Z',
        expires_at: '2026-12-05T13:45:00Z',
        quotes: [],
        invoice: null,
        review: null,
      },
    ]);

    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter>
            <EVRescuePage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText(/Searching verified online agents within 15 km/i),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/Nearby Service Agents Available Near Your Pin/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/\+91-98450-/i).length).toBeGreaterThanOrEqual(5);

    vi.restoreAllMocks();
  });
});
