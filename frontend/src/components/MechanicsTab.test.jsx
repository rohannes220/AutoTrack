import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../services/apiClient.js';
import MechanicsTab from './MechanicsTab.jsx';

vi.mock('../services/apiClient.js', () => ({
  api: { listMechanics: vi.fn() },
}));

const MECHANICS = [
  { id: 'm1', name: 'Alex Rivera', position: 'Lead Technician', activeRepairs: 2 },
  { id: 'm2', name: 'Casey Brooks', position: 'Apprentice', activeRepairs: 1 },
  { id: 'm3', name: 'Dana Kim', position: 'Body Specialist', activeRepairs: 0 },
];

afterEach(() => {
  vi.clearAllMocks();
});

describe('MechanicsTab', () => {
  it('shows a loading message, then one card per mechanic', async () => {
    api.listMechanics.mockResolvedValue(MECHANICS);

    render(<MechanicsTab />);

    expect(screen.getByText('Loading mechanics…')).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: 'Mechanics' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  });

  it.each([
    ['Alex Rivera', 'Lead Technician', '2 active repairs'],
    ['Casey Brooks', 'Apprentice', '1 active repair'],
    ['Dana Kim', 'Body Specialist', '0 active repairs'],
  ])("shows %s's position and active repair count", async (name, position, active) => {
    api.listMechanics.mockResolvedValue(MECHANICS);

    render(<MechanicsTab />);

    const card = await screen.findByRole('article', { name });
    expect(within(card).getByRole('heading', { name })).toBeInTheDocument();
    expect(within(card).getByText(position)).toBeInTheDocument();
    expect(within(card).getByText(active)).toBeInTheDocument();
  });

  it('says so when there are no mechanics', async () => {
    api.listMechanics.mockResolvedValue([]);

    render(<MechanicsTab />);

    expect(await screen.findByText('No mechanics yet.')).toBeInTheDocument();
  });

  it('shows an alert when loading fails', async () => {
    api.listMechanics.mockRejectedValue(new Error('Forbidden'));

    render(<MechanicsTab />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
  });
});
