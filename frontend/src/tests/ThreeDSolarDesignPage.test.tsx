import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../contexts/AuthContext';
import { ThreeDSolarDesignPage } from '../pages/ThreeDSolarDesignPage';
import {
  autoFillOptimalPanels,
  canPlacePanel,
  estimateShadingLossPct,
} from '../utils/roofPlacement';

describe('roofPlacement utilities', () => {
  it('enforces parapet setback and obstruction collision boundaries', () => {
    const outOfBounds = canPlacePanel(
      { x: 5.8, z: 0, rotated: false },
      [],
      12,
      9,
      -3.2,
      -2.2,
      2.2,
    );
    expect(outOfBounds.valid).toBe(false);

    const hitsTank = canPlacePanel(
      { x: -3.2, z: -2.2, rotated: false },
      [],
      12,
      9,
      -3.2,
      -2.2,
      2.2,
    );
    expect(hitsTank.valid).toBe(false);

    const autoPanels = autoFillOptimalPanels(12, 9, -3.2, -2.2, 2.2);
    expect(autoPanels.length).toBeGreaterThan(6);
    expect(estimateShadingLossPct(autoPanels, -3.2, -2.2, 2.5, 9.0)).toBeGreaterThanOrEqual(0);
  });
});

describe('ThreeDSolarDesignPage', () => {
  it('renders 3D studio controls, clear/auto-fill, and A/B snapshot comparison', () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <MemoryRouter>
            <ThreeDSolarDesignPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('heading', {
        name: /Solar Rooftop 3D Visualization & Panel Placement/i,
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Snapshot Slot A/i }));
    fireEvent.click(screen.getByRole('button', { name: /Clear Roof/i }));
    expect(screen.getByText(/Cleared all panels\./i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Auto-Fill Grid/i }));
    expect(screen.getByText(/Auto-placed/i)).toBeInTheDocument();
  });
});
