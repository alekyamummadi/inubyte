import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/auth/AuthContext';

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  } as Response;
}

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

function seedSession(role: 'USER' | 'ADMIN' = 'USER') {
  localStorage.setItem('event-ticket-token', 'test-token');
  localStorage.setItem('event-ticket-user', JSON.stringify({
    id: 'user-1',
    name: 'Test User',
    email: 'test@example.com',
    role
  }));
}

describe('Frontend authentication and events dashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('registers an account through the API and shows a success message', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({
      id: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER'
    }, 201));
    const user = userEvent.setup();

    renderApp('/register');

    await user.type(screen.getByLabelText(/name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Alekya@13752');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/registration successful/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/register', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'Alekya@13752'
      })
    }));
  });

  it('logs in, persists the JWT, and opens the events dashboard', async () => {
    const userProfile = {
      id: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER'
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ token: 'signed.jwt.token', user: userProfile }))
      .mockResolvedValueOnce(jsonResponse([]));
    const user = userEvent.setup();

    renderApp('/login');

    await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Alekya@13752');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(localStorage.getItem('event-ticket-token')).toBe('signed.jwt.token');
    expect(JSON.parse(localStorage.getItem('event-ticket-user') ?? '{}')).toEqual(userProfile);
    expect(fetchMock).toHaveBeenLastCalledWith('/api/events', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer signed.jwt.token' })
    }));
  });

  it('redirects unauthenticated users from protected pages to login', async () => {
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('sends all event search filters and renders the filtered results', async () => {
    seedSession();
    fetchMock
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([{
        id: 'event-1',
        eventCode: 'EVT-JAZZ',
        name: 'Jazz Night',
        venue: 'Harbor Hall',
        category: 'concert',
        dateTime: '2027-06-01T19:00:00.000Z',
        ticketPrice: '50',
        availableSeats: 20
      }]));
    const user = userEvent.setup();

    renderApp('/events');

    await screen.findByRole('heading', { name: /upcoming events/i });
    await user.type(screen.getByLabelText(/name/i), 'Jazz');
    await user.type(screen.getByLabelText(/venue/i), 'Harbor');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/from date/i), '2027-01-01');
    await user.type(screen.getByLabelText(/to date/i), '2027-12-31');
    await user.type(screen.getByLabelText(/minimum price/i), '20');
    await user.type(screen.getByLabelText(/maximum price/i), '80');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(await screen.findByText('Jazz Night')).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenLastCalledWith(
        expect.stringContaining('/api/events/search?'),
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer test-token' })
        })
      );
    });

    const requestUrl = fetchMock.mock.calls.at(-1)?.[0] as string;
    const search = new URL(requestUrl, 'http://localhost').searchParams;
    expect(search.get('name')).toBe('Jazz');
    expect(search.get('venue')).toBe('Harbor');
    expect(search.get('category')).toBe('concert');
    expect(search.get('startDate')).toBe('2027-01-01');
    expect(search.get('endDate')).toBe('2027-12-31');
    expect(search.get('minPrice')).toBe('20');
    expect(search.get('maxPrice')).toBe('80');
  });

  it('does not allow a regular user to access the admin area', async () => {
    seedSession('USER');
    fetchMock.mockResolvedValueOnce(jsonResponse([]));

    renderApp('/admin');

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /admin dashboard/i })).not.toBeInTheDocument();
  });
});
