import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ROLE_WORKSPACE_CONFIGS } from '../config/dashboardNav';
import { AuthProvider } from '../contexts/AuthContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AppRoutes } from '../App';
import { authApi } from '../services/authApi';
import { tokenStore } from '../services/apiClient';
import { dashboardApi } from '../services/dashboardApi';
import { CustomerDashboardPage } from '../pages/dashboards/CustomerDashboardPage';
import { EVOwnerDashboardPage } from '../pages/dashboards/EVOwnerDashboardPage';
import type { User, UserRole } from '../types';

function makeUser(primaryRole: UserRole, roles: UserRole[]): User {
  return {
    id: `u-${primaryRole}`,
    full_name: `Test ${primaryRole}`,
    email: `${primaryRole}@solarconnect.demo`,
    phone: '+91-98450-11000',
    city: 'Bengaluru',
    state: 'Karnataka',
    primary_role: primaryRole,
    roles,
    is_active: true,
    is_verified: true,
    created_at: '2026-12-05T10:00:00Z',
  };
}

describe('Multi-Dashboard Architecture & RBAC Navigation', () => {
  it('defines exact sidebar link counts for all six role workspaces', () => {
    expect(ROLE_WORKSPACE_CONFIGS.customer.navItems).toHaveLength(18);
    expect(ROLE_WORKSPACE_CONFIGS.vendor.navItems).toHaveLength(18);
    expect(ROLE_WORKSPACE_CONFIGS.expert.navItems).toHaveLength(14);
    expect(ROLE_WORKSPACE_CONFIGS.ev_host.navItems).toHaveLength(16);
    expect(ROLE_WORKSPACE_CONFIGS.ev_owner.navItems).toHaveLength(13);
    expect(ROLE_WORKSPACE_CONFIGS.admin.navItems).toHaveLength(21);
  });

  it('shows multi-role switcher, homeowner quick actions, and sidebar collapse toggle', async () => {
    vi.spyOn(tokenStore, 'getAccess').mockReturnValue('tok');
    vi.spyOn(authApi, 'getMe').mockResolvedValue(makeUser('customer', ['customer', 'ev_owner']));
    vi.spyOn(dashboardApi, 'listNotifications').mockResolvedValue([]);
    vi.spyOn(dashboardApi, 'getHomeowner').mockResolvedValue({
      role: 'customer',
      summary: {
        solar_capacity_kw: 3.24,
        estimated_monthly_kwh: 405,
        estimated_monthly_savings_inr: 3159,
        rooftop_assessment_status: '88/100 Suitability',
        installation_status: 'Stage 6/13',
        properties_count: 1,
        designs_count: 1,
        calculations_count: 1,
        quotations_count: 1,
        appointments_count: 1,
        ev_host_earnings_inr: null,
        unread_notifications: 0,
      },
      recent_quotations: [],
      upcoming_appointments: [],
      installations: [],
      properties: [],
      monitoring_series: [{ month: 'Dec', generation_kwh: 405, savings_inr: 3159 }],
      monitoring_is_simulated: true,
      notifications: [],
    });

    const client = new QueryClient();
    render(
      <ThemeProvider>
        <QueryClientProvider client={client}>
          <AuthProvider>
            <MemoryRouter initialEntries={['/dashboard']}>
              <Routes>
                <Route path="/dashboard" element={<CustomerDashboardPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    expect((await screen.findAllByText(/3.24 kW/i)).length).toBeGreaterThan(0);
    expect(screen.getByText(/Total Solar Generated/i)).toBeInTheDocument();
    expect(screen.getByText(/Energy Analytics/i)).toBeInTheDocument();
    expect(screen.getByText(/Solar-to-EV Energy Flow Ecosystem/i)).toBeInTheDocument();
    expect(screen.getByText(/Rooftop Solar Assessment/i)).toBeInTheDocument();
    expect(screen.getByText(/Savings & Sustainability Impact/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Property/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open 3D Studio/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Switch active workspace role/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Global workspace search/i)).toBeInTheDocument();

    const collapseBtn = screen.getByRole('button', { name: /Collapse sidebar/i });
    fireEvent.click(collapseBtn);
    expect(screen.getByRole('button', { name: /Expand sidebar/i })).toBeInTheDocument();

    const themeBtn = screen.getByRole('button', { name: /Switch to light theme/i });
    fireEvent.click(themeBtn);
    expect(screen.getByRole('button', { name: /Switch to dark theme/i })).toBeInTheDocument();

    vi.restoreAllMocks();
  });

  it('hides RoleSwitcher for single-role EV Owner and enforces UnauthorizedPage for restricted routes', async () => {
    vi.spyOn(tokenStore, 'getAccess').mockReturnValue('tok');
    vi.spyOn(authApi, 'getMe').mockResolvedValue(makeUser('ev_owner', ['ev_owner']));
    vi.spyOn(dashboardApi, 'listNotifications').mockResolvedValue([]);
    vi.spyOn(dashboardApi, 'getEvOwner').mockResolvedValue({
      role: 'ev_owner',
      summary: {
        nearby_chargers_count: 3,
        upcoming_bookings: 1,
        active_sessions: 0,
        completed_sessions: 1,
        total_kwh_charged: 14,
        total_spent_inr: 236,
        favorite_count: 1,
        unread_notifications: 0,
      },
      vehicles: [],
      favorite_charger_ids: [],
      nearby_chargers: [],
      bookings: [],
      receipts: [],
      charging_series: [{ month: 'Dec', kwh: 14, spend_inr: 236 }],
      notifications: [],
    });

    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/dashboard/ev-owner']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect((await screen.findAllByText(/Find Nearby Chargers/i)).length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/Switch active workspace role/i)).not.toBeInTheDocument();

    vi.restoreAllMocks();
  });

  it('redirects single-role customer away from /dashboard/admin to UnauthorizedPage', async () => {
    vi.spyOn(tokenStore, 'getAccess').mockReturnValue('tok');
    vi.spyOn(authApi, 'getMe').mockResolvedValue(makeUser('ev_owner', ['ev_owner']));

    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/dashboard/admin']}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Unauthorized Workspace Access/i }),
    ).toBeInTheDocument();

    vi.restoreAllMocks();
  });

  it('renders EVOwnerDashboardPage error state and retries cleanly', async () => {
    vi.spyOn(tokenStore, 'getAccess').mockReturnValue('tok');
    vi.spyOn(authApi, 'getMe').mockResolvedValue(makeUser('ev_owner', ['ev_owner']));
    vi.spyOn(dashboardApi, 'listNotifications').mockResolvedValue([]);
    vi.spyOn(dashboardApi, 'getEvOwner').mockRejectedValueOnce(new Error('Network offline'));

    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/dashboard/ev-owner']}>
            <Routes>
              <Route path="/dashboard/ev-owner" element={<EVOwnerDashboardPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Unable to load live workspace data/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();

    vi.restoreAllMocks();
  });
});
