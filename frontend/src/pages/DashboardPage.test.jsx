import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import DashboardPage from './DashboardPage.jsx';

vi.mock('../services/apiClient.js', () => ({
  getCurrentMechanicId: () => 'm1',
  setAuthToken: vi.fn(),
  setUnauthorizedHandler: vi.fn(),
  api: {
    listRepairs: vi.fn().mockResolvedValue([]),
    listVehicles: vi.fn().mockResolvedValue([]),
    listCustomers: vi.fn().mockResolvedValue([]),
    listMechanics: vi.fn().mockResolvedValue([]),
  },
}));

const TAB_NAMES = ['Repairs', 'Vehicles', 'Customers', 'Mechanics'];

describe('DashboardPage', () => {
  it('shows the four tabs with Repairs selected', () => {
    render(<DashboardPage />);

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(TAB_NAMES);
    expect(screen.getByRole('tab', { name: 'Repairs' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tablist')).toHaveAccessibleName('Dashboard sections');
  });

  it('shows only the Repairs panel at first', () => {
    render(<DashboardPage />);

    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Repairs');
  });

  it('switches panels when a tab is clicked', () => {
    render(<DashboardPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Customers' }));

    expect(screen.getByRole('tab', { name: 'Customers' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Repairs' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Customers');
  });

  it('keeps only the selected tab in the tab order', () => {
    render(<DashboardPage />);

    expect(screen.getByRole('tab', { name: 'Repairs' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'Vehicles' })).toHaveAttribute('tabindex', '-1');
  });

  it.each([
    ['ArrowRight', 'Repairs', 'Vehicles'],
    ['ArrowLeft', 'Repairs', 'Mechanics'],
    ['ArrowRight', 'Mechanics', 'Repairs'],
    ['End', 'Repairs', 'Mechanics'],
    ['Home', 'Mechanics', 'Repairs'],
  ])('%s from %s selects and focuses %s', (key, from, to) => {
    render(<DashboardPage />);
    fireEvent.click(screen.getByRole('tab', { name: from }));

    fireEvent.keyDown(screen.getByRole('tab', { name: from }), { key });

    const target = screen.getByRole('tab', { name: to });
    expect(target).toHaveAttribute('aria-selected', 'true');
    expect(target).toHaveFocus();
  });
});

describe('App', () => {
  // The dashboard now sits behind login, so start from a saved mechanic session.
  it('renders the dashboard under the AutoTrack heading for a signed-in mechanic', () => {
    sessionStorage.setItem(
      'autotrack.session',
      JSON.stringify({ token: 't', role: 'mechanic', id: 'm1', name: 'Alex Rivera' }),
    );
    render(<App />);

    expect(screen.getByRole('heading', { name: 'AutoTrack' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Dashboard sections' })).toBeInTheDocument();
  });
});
