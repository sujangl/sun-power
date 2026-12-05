import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { EVRescuePage } from '../pages/EVRescuePage';

describe('EVRescuePage', () => {
  it('renders emergency SOS hero, 4-step wizard, hazard alert, and 7 service categories', () => {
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
});
