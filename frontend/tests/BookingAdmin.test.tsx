import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/auth/AuthContext';

const fetchMock = vi.fn();
const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  } as Response;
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

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Booking flow, my bookings, and admin controls', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('books the selected ticket quantity and disables sold-out or past events', async () => {
    seedSession();
    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    fetchMock
      .mockResolvedValueOnce(jsonResponse([
        {
          id: 'event-open',
          eventCode: 'OPEN',
          name: 'Open Jazz Night',
          venue: 'Main Hall',
          category: 'concert',
          dateTime: futureDate,
          ticketPrice: '40',
          availableSeats: 10
        },
        {
          id: 'event-sold',
          eventCode: 'SOLD',
          name: 'Sold Out Show',
          venue: 'Arena',
          category: 'concert',
          dateTime: futureDate,
          ticketPrice: '50',
          availableSeats: 0
        },
        {
          id: 'event-past',
          eventCode: 'PAST',
          name: 'Past Theatre',
          venue: 'Old Theatre',
          category: 'theatre',
          dateTime: pastDate,
          ticketPrice: '30',
          availableSeats: 10
        }
      ]))
      .mockResolvedValueOnce(jsonResponse({
        id: 'booking-1',
        ticketsCount: 2,
        totalPrice: '80',
        status: 'confirmed'
      }, 201));
    const user = userEvent.setup();

    renderApp('/events');

    expect(await screen.findByText('Open Jazz Night')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book tickets for sold out show/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /book tickets for past theatre/i })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /book tickets for open jazz night/i }));
    await user.clear(screen.getByLabelText(/ticket quantity/i));
    await user.type(screen.getByLabelText(/ticket quantity/i), '2');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith('/api/events/event-open/book', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ tickets: 2 })
    }));
  });

  it("lists the user's bookings and cancels an eligible booking", async () => {
    seedSession();
    fetchMock
      .mockResolvedValueOnce(jsonResponse([{
        id: 'booking-1',
        eventId: 'event-1',
        ticketsCount: 2,
        totalPrice: '80',
        bookedAt: new Date().toISOString(),
        status: 'confirmed',
        event: {
          id: 'event-1',
          eventCode: 'JAZZ',
          name: 'My Jazz Night',
          venue: 'Main Hall',
          category: 'concert',
          dateTime: futureDate,
          ticketPrice: '40',
          availableSeats: 8
        }
      }]))
      .mockResolvedValueOnce(jsonResponse({
        id: 'booking-1',
        status: 'cancelled'
      }));
    const user = userEvent.setup();

    renderApp('/bookings');

    expect(await screen.findByText('My Jazz Night')).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));

    expect(await screen.findByText(/booking cancelled/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith('/api/bookings/booking-1/cancel', expect.objectContaining({
      method: 'POST'
    }));
  });

  it('allows admins to create events and add seats', async () => {
    seedSession('ADMIN');
    fetchMock
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({
        id: 'event-new',
        eventCode: 'NEW-1',
        name: 'New Event',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: '55',
        availableSeats: 20
      }, 201))
      .mockResolvedValueOnce(jsonResponse({
        id: 'event-new',
        eventCode: 'NEW-1',
        name: 'New Event',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: '55',
        availableSeats: 30
      }));
    const user = userEvent.setup();

    renderApp('/admin');

    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/event code/i), 'NEW-1');
    await user.type(screen.getByLabelText(/event name/i), 'New Event');
    await user.type(screen.getByLabelText(/^venue$/i), 'Grand Hall');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/event date and time/i), futureDate.slice(0, 16));
    await user.type(screen.getByLabelText(/ticket price/i), '55');
    await user.type(screen.getByLabelText(/available seats/i), '20');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByText('New Event')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/events', expect.objectContaining({
      method: 'POST'
    }));

    await user.type(screen.getByLabelText(/seats to add for new-1/i), '10');
    await user.click(screen.getByRole('button', { name: /add seats for new-1/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/events/event-new/add-seats',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ seats: 10 })
      })
    ));
    expect(await screen.findByText(/30 seats available/i)).toBeInTheDocument();
  });

  it('allows admins to edit and delete events', async () => {
    seedSession('ADMIN');
    const existing = {
      id: 'event-1',
      eventCode: 'EDIT-1',
      name: 'Original Event',
      venue: 'Grand Hall',
      category: 'concert',
      dateTime: futureDate,
      ticketPrice: '55',
      availableSeats: 20
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse([existing]))
      .mockResolvedValueOnce(jsonResponse({ ...existing, name: 'Updated Event' }))
      .mockResolvedValueOnce(jsonResponse(undefined, 204));
    const user = userEvent.setup();
    vi.stubGlobal('confirm', vi.fn(() => true));

    renderApp('/admin');

    expect(await screen.findByText('Original Event')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /edit edit-1/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Updated Event');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByText('Updated Event')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /delete edit-1/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/events/event-1',
      expect.objectContaining({ method: 'DELETE' })
    ));
    expect(screen.queryByText('Updated Event')).not.toBeInTheDocument();
  });
});
