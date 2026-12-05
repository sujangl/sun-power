import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { RescueAgentDashboardPage } from '../pages/dashboards/RescueAgentDashboardPage';
import { AdminDashboardPage } from '../pages/dashboards/AdminDashboardPage';

function wrap(ui: React.ReactElement) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('EV Rescue Agent & Admin Dashboards', () => {
  it('renders RescueAgentDashboardPage registration and tabs', () => {
    wrap(<RescueAgentDashboardPage />);
    expect(
      screen.getByRole('heading', { name: /EV Rescue Technician Console/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Register as an EV Rescue Service Agent/i),
    ).toBeInTheDocument();
  });

  it('renders AdminDashboardPage EV Rescue governance sections', () => {
    wrap(<AdminDashboardPage />);
    expect(
      screen.getByRole('heading', { name: /Platform Governance Console/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Service Agent Verification & Status Queue/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/EV Rescue Requests Monitor/i)).toBeInTheDocument();
  });
});
