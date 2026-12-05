import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { ExpertsPage } from '../pages/ExpertsPage';

describe('ExpertsPage', () => {
  it('renders expert directory, filters by city, and opens 1-on-1 booking modal', () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter>
            <ExpertsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('heading', { name: /One-on-One Solar Expert Consultation/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Dr\. Vikram Rao/i)).toBeInTheDocument();
    expect(screen.getByText(/Ananya Hegde/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Filter by city/i), {
      target: { value: 'Pune' },
    });
    expect(screen.getByText(/Rohan Deshmukh/i)).toBeInTheDocument();
    expect(screen.queryByText(/Dr\. Vikram Rao/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Book 1-on-1/i }));
    expect(screen.getByText(/Book Rohan Deshmukh/i)).toBeInTheDocument();
  });
});
