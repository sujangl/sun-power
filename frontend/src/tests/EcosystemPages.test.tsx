import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { VendorsPage } from '../pages/VendorsPage';
import { SchemesPage } from '../pages/SchemesPage';
import { InstallationGuidePage } from '../pages/InstallationGuidePage';
import { CommunityPage } from '../pages/CommunityPage';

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

describe('SolarConnect Ecosystem Pages', () => {
  it('renders VendorsPage', () => {
    wrap(<VendorsPage />);
    expect(screen.getByText(/Kaveri Solar Systems Pvt\. Ltd\./i)).toBeInTheDocument();
  });

  it('renders SchemesPage with subsidy eligibility check', async () => {
    wrap(<SchemesPage />);
    fireEvent.click(screen.getByRole('button', { name: /Check Subsidy/i }));
    expect(
      await screen.findByText(/PM Surya Ghar central subsidy/i),
    ).toBeInTheDocument();
  });

  it('renders 13-Stage InstallationGuidePage', () => {
    wrap(<InstallationGuidePage />);
    expect(screen.getByText(/1\. Site Survey & Shadow Audit/i)).toBeInTheDocument();
    expect(screen.getByText(/13\. Subsidy Disbursement & Handover/i)).toBeInTheDocument();
  });

  it('renders CommunityPage collectives', () => {
    wrap(<CommunityPage />);
    expect(screen.getByText(/Indiranagar 100ft Rd Solar Collective/i)).toBeInTheDocument();
  });
});
