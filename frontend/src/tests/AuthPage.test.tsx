import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { AuthPage } from '../pages/AuthPage';

function renderAuthPage() {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter>
          <AuthPage />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('AuthPage', () => {
  it('switches between sign in and register modes and shows demo roles', () => {
    renderAuthPage();
    expect(screen.getByText(/Sign in to SolarConnect/i)).toBeInTheDocument();
    expect(screen.getByText(/Homeowner \/ EV Driver/i)).toBeInTheDocument();
    expect(screen.getByText(/Private EV Charger Host/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Register/i }));
    expect(screen.getByText(/Create your SolarConnect account/i)).toBeInTheDocument();
    expect(screen.getByText(/Account Role/i)).toBeInTheDocument();
  });
});
