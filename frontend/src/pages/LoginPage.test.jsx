import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LoginPage from './LoginPage.jsx';

function renderLogin(login = vi.fn().mockResolvedValue(undefined)) {
  render(<LoginPage onLogin={login} />);
  return login;
}

function fill(email, password) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
}

describe('LoginPage', () => {
  it('defaults to customer login and submits the role, email and password', async () => {
    const login = renderLogin();

    expect(screen.getByRole('radio', { name: 'Customer' })).toBeChecked();
    fill('jordan@example.test', 'secret-123');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith('customer', 'jordan@example.test', 'secret-123'),
    );
  });

  it('switches to mechanic login', async () => {
    const login = renderLogin();

    fireEvent.click(screen.getByRole('radio', { name: 'Mechanic' }));
    fill('alex@example.test', 'secret-123');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith('mechanic', 'alex@example.test', 'secret-123'),
    );
    expect(screen.getByRole('heading', { name: 'Mechanic login' })).toBeInTheDocument();
  });

  it('shows the error message from a failed login and lets the user retry', async () => {
    const login = renderLogin(vi.fn().mockRejectedValue(new Error('Invalid email or password')));

    fill('jordan@example.test', 'wrong-pass');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
    expect(login).toHaveBeenCalledTimes(1);
  });

  it('disables the button while logging in', async () => {
    let resolve;
    renderLogin(vi.fn(() => new Promise((r) => (resolve = r))));

    fill('jordan@example.test', 'secret-123');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('button', { name: 'Logging in…' })).toBeDisabled();
    resolve();
  });

  it('labels every input and requires both fields', () => {
    renderLogin();

    expect(screen.getByLabelText('Email')).toBeRequired();
    expect(screen.getByLabelText('Password')).toBeRequired();
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });
});
