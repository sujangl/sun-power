import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { SolarCalculatorPage } from '../pages/SolarCalculatorPage';

function renderCalculator() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter>
          <SolarCalculatorPage />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('SolarCalculatorPage', () => {
  it('renders sizing KPIs, 25-year ROI chart tabs, and usage bill simulator', async () => {
    renderCalculator();
    expect(
      screen.getByRole('heading', {
        name: /Solar Energy, Installation Cost & 25-Year ROI Calculator/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Recommended System/i)).toBeInTheDocument();
    expect(screen.getByText(/PM Surya Ghar Subsidy/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Annual Savings & kWh/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simulate Monthly Net-Metering Bill/i }));
    expect(await screen.findByText(/With Solar Net-Metering/i)).toBeInTheDocument();
  });
});
