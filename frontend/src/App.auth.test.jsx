import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

vi.mock('./pages/DashboardPage.jsx', () => ({ default: () => <p>mechanic dashboard</p> }));
vi.mock('./pages/CustomerPortal.jsx', () => ({ default: () => <p>customer portal</p> }));

function saveSession(role, name) {
  sessionStorage.setItem('autotrack.session', JSON.stringify({ token: 't', role, id: 'x', name }));
}

beforeEach(() => {
  sessionStorage.clear();
});

describe('App routing by role', () => {
  it('shows the login page when signed out', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'AutoTrack' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByText('mechanic dashboard')).not.toBeInTheDocument();
  });

  it('shows the dashboard to a mechanic and the portal to a customer', () => {
    saveSession('mechanic', 'Alex Rivera');
    const { unmount } = render(<App />);
    expect(screen.getByText('mechanic dashboard')).toBeInTheDocument();
    expect(screen.queryByText('customer portal')).not.toBeInTheDocument();
    unmount();

    saveSession('customer', 'Jordan Lee');
    render(<App />);
    expect(screen.getByText('customer portal')).toBeInTheDocument();
    expect(screen.queryByText('mechanic dashboard')).not.toBeInTheDocument();
  });

  it('shows who is signed in and logs out back to the login page', () => {
    saveSession('customer', 'Jordan Lee');
    render(<App />);

    expect(screen.getByText(/Jordan Lee/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
    expect(sessionStorage.getItem('autotrack.session')).toBeNull();
  });
});
