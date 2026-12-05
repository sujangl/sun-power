import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('SolarConnect App Shell', () => {
  it('renders the landing page hero and core module cards', () => {
    render(<App />);
    expect(
      screen.getByText(/Design Your Solar Roof\. Monetize Your EV Charger\./i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /3D Rooftop & Panel Designer/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /EV Charging Marketplace/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /1-on-1 Solar Experts/i }),
    ).toBeInTheDocument();
  });
});
