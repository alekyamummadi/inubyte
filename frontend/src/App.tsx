import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate
} from 'react-router-dom';
import { ApiError, get, post, put, remove } from './api/client';
import { AuthProvider, useAuth } from './auth/AuthContext';

interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number | string;
  availableSeats: number;
}

function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/events" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/events');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">EVENTLINE</p>
        <h1>Sign in</h1>
        <p className="muted">Find your next unforgettable event.</p>
        <form onSubmit={handleSubmit}>
          <label>
            Email
            <input
              autoComplete="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {error && <p className="error-message" role="alert">{error}</p>}
          <button type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="form-footer">
          New to Eventline? <Link to="/register">Create an account</Link>
        </p>
      </section>
    </main>
  );
}

function RegisterPage() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/events" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(name, email, password);
      setMessage('Registration successful. Sign in to continue.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to register');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <p className="eyebrow">EVENTLINE</p>
        <h1>Create your account</h1>
        <p className="muted">One account for the events you love.</p>
        <form onSubmit={handleSubmit}>
          <label>
            Name
            <input
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
          <label>
            Email
            <input
              autoComplete="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              autoComplete="new-password"
              type="password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {message && <p className="success-message" role="status">{message}</p>}
          {error && <p className="error-message" role="alert">{error}</p>}
          <button type="submit" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p className="form-footer">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
        {message && (
          <button className="text-button" type="button" onClick={() => navigate('/login')}>
            Continue to sign in
          </button>
        )}
      </section>
    </main>
  );
}

function ProtectedRoute({
  children,
  adminOnly = false
}: {
  children: JSX.Element;
  adminOnly?: boolean;
}) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'ADMIN') return <Navigate to="/events" replace />;
  return children;
}

function EventCard({
  event,
  onBooked
}: {
  event: EventItem;
  onBooked: (eventId: string, tickets: number) => void;
}) {
  const [quantity, setQuantity] = useState('1');
  const [bookingOpen, setBookingOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const unavailable = event.availableSeats < 1 || new Date(event.dateTime).getTime() <= Date.now();

  async function submitBooking(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    setError('');
    const tickets = Number(quantity);
    try {
      await post(`/events/${event.id}/book`, { tickets });
      onBooked(event.id, tickets);
      setBookingOpen(false);
      setFeedback('Booking confirmed');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to book tickets');
    }
  }

  return (
    <article className="event-card">
      <div className="event-art" aria-hidden="true">
        <span>{event.category.slice(0, 1).toUpperCase()}</span>
      </div>
      <div className="event-details">
        <p className="event-category">{event.category}</p>
        <h2>{event.name}</h2>
        <p>{event.venue}</p>
        <p>{new Date(event.dateTime).toLocaleString()}</p>
        <div className="event-meta">
          <span>${Number(event.ticketPrice).toFixed(2)}</span>
          <span>{event.availableSeats} seats left</span>
        </div>
        <button
          type="button"
          disabled={unavailable}
          aria-label={`Book tickets for ${event.name}`}
          onClick={() => setBookingOpen(true)}
        >
          Book tickets
        </button>
        {feedback && <p role="status">{feedback}</p>}
        {error && <p className="error-message" role="alert">{error}</p>}
      </div>
      {bookingOpen && (
        <div className="modal-backdrop">
          <section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby={`booking-${event.id}`}>
            <h2 id={`booking-${event.id}`}>Book {event.name}</h2>
            <form onSubmit={submitBooking}>
              <label>
                Ticket quantity
                <input
                  type="number"
                  min="1"
                  max={event.availableSeats}
                  value={quantity}
                  onChange={(change) => setQuantity(change.target.value)}
                  required
                />
              </label>
              <p>Total: ${(Number(event.ticketPrice) * Number(quantity || 0)).toFixed(2)}</p>
              {error && <p className="error-message" role="alert">{error}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setBookingOpen(false)}>
                  Close
                </button>
                <button type="submit">Confirm booking</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </article>
  );
}

function DashboardHeader() {
  const { user, logout } = useAuth();
  return (
    <header className="topbar">
      <Link className="brand" to="/events">EVENTLINE</Link>
      <nav aria-label="Main navigation">
        <Link to="/events">Events</Link>
        <Link to="/bookings">My bookings</Link>
        {user?.role === 'ADMIN' && <Link to="/admin">Admin</Link>}
      </nav>
      <div className="account">
        <span>{user?.name}</span>
        <button className="secondary-button" type="button" onClick={logout}>Sign out</button>
      </div>
    </header>
  );
}

function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState({
    name: '',
    venue: '',
    category: '',
    startDate: '',
    endDate: '',
    minPrice: '',
    maxPrice: ''
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvents = useCallback(async (path = '/events') => {
    setLoading(true);
    setError('');
    try {
      setEvents(await get<EventItem[]>(path));
    } catch (requestError) {
      setError(requestError instanceof ApiError
        ? requestError.message
        : 'Unable to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function updateFilter(field: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parameters = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) parameters.set(key, value);
    });
    const query = parameters.toString();
    void loadEvents(query ? `/events/search?${query}` : '/events');
  }

  function handleBooked(eventId: string, tickets: number) {
    setEvents((current) => current.map((event) => (
      event.id === eventId
        ? { ...event, availableSeats: event.availableSeats - tickets }
        : event
    )));
  }

  return (
    <main className="dashboard">
      <DashboardHeader />

      <section className="hero">
        <p className="eyebrow">MAKE IT A NIGHT TO REMEMBER</p>
        <h1>Find your next <span>live moment.</span></h1>
        <p>Discover concerts, conferences, theatre, and more.</p>
      </section>

      <section className="events-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR CITY, YOUR SCENE</p>
            <h2>Upcoming events</h2>
          </div>
          <span className="result-count">{events.length} events</span>
        </div>

        <form className="filter-panel" onSubmit={handleSearch}>
          <label>
            Name
            <input value={filters.name} onChange={(event) => updateFilter('name', event.target.value)} />
          </label>
          <label>
            Venue
            <input value={filters.venue} onChange={(event) => updateFilter('venue', event.target.value)} />
          </label>
          <label>
            Category
            <select value={filters.category} onChange={(event) => updateFilter('category', event.target.value)}>
              <option value="">All categories</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </label>
          <label>
            From date
            <input type="date" value={filters.startDate} onChange={(event) => updateFilter('startDate', event.target.value)} />
          </label>
          <label>
            To date
            <input type="date" value={filters.endDate} onChange={(event) => updateFilter('endDate', event.target.value)} />
          </label>
          <label>
            Minimum price
            <input type="number" min="0" value={filters.minPrice} onChange={(event) => updateFilter('minPrice', event.target.value)} />
          </label>
          <label>
            Maximum price
            <input type="number" min="0" value={filters.maxPrice} onChange={(event) => updateFilter('maxPrice', event.target.value)} />
          </label>
          <button type="submit">Search</button>
        </form>

        {error && <p className="error-message" role="alert">{error}</p>}
        {loading ? (
          <p role="status">Loading events…</p>
        ) : events.length ? (
          <div className="event-grid">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBooked={handleBooked} />
            ))}
          </div>
        ) : (
          <p className="empty-state">No events match your search yet.</p>
        )}
      </section>
    </main>
  );
}

interface BookingItem {
  id: string;
  ticketsCount: number;
  totalPrice: number | string;
  status: string;
  event: EventItem;
}

function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBookings(await get<BookingItem[]>('/bookings/me'));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function cancel(id: string) {
    setError('');
    try {
      const updated = await post<BookingItem>(`/bookings/${id}/cancel`, {});
      setBookings((current) => current.map((booking) => (
        booking.id === id ? { ...booking, status: updated.status } : booking
      )));
      setNotice('Booking cancelled');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to cancel booking');
    }
  }

  return (
    <main className="dashboard">
      <DashboardHeader />
      <section className="events-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR PLANS</p>
            <h1>My bookings</h1>
          </div>
        </div>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert" className="error-message">{error}</p>}
        {loading ? <p role="status">Loading bookings…</p> : bookings.length ? (
          <div className="event-grid">
            {bookings.map((booking) => {
              const eligible = booking.status === 'confirmed'
                && new Date(booking.event.dateTime).getTime() > Date.now();
              return (
                <article className="event-card booking-card" key={booking.id}>
                  <div className="event-details">
                    <p className="event-category">{booking.status}</p>
                    <h2>{booking.event.name}</h2>
                    <p>{booking.event.venue}</p>
                    <p>{booking.ticketsCount} tickets</p>
                    <p>${Number(booking.totalPrice).toFixed(2)}</p>
                    {eligible && (
                      <button type="button" onClick={() => void cancel(booking.id)}>
                        Cancel booking
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : <p className="empty-state">You have no bookings yet.</p>}
      </section>
    </main>
  );
}

interface EventFormValues {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  availableSeats: string;
}

const emptyEventForm: EventFormValues = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '',
  availableSeats: ''
};

function toLocalDateTime(value: string) {
  return new Date(value).toISOString().slice(0, 16);
}

function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [form, setForm] = useState<EventFormValues>(emptyEventForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [seatCounts, setSeatCounts] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const loadEvents = useCallback(async () => {
    try {
      setEvents(await get<EventItem[]>('/events'));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load events');
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function updateForm(field: keyof EventFormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function editEvent(event: EventItem) {
    setEditingId(event.id);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toLocalDateTime(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      availableSeats: String(event.availableSeats)
    });
  }

  async function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const payload = {
      ...form,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      availableSeats: Number(form.availableSeats)
    };

    try {
      if (editingId) {
        const updated = await put<EventItem>(`/events/${editingId}`, payload);
        setEvents((current) => current.map((item) => item.id === editingId ? updated : item));
        setEditingId(null);
      } else {
        const created = await post<EventItem>('/events', payload);
        setEvents((current) => [...current, created]);
      }
      setForm(emptyEventForm);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save event');
    }
  }

  async function addSeats(eventId: string) {
    const seats = Number(seatCounts[eventId]);
    setError('');
    try {
      const updated = await post<EventItem>(`/events/${eventId}/add-seats`, { seats });
      setEvents((current) => current.map((item) => item.id === eventId ? updated : item));
      setSeatCounts((current) => ({ ...current, [eventId]: '' }));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to add seats');
    }
  }

  async function deleteEvent(event: EventItem) {
    if (!window.confirm(`Delete ${event.name}?`)) return;
    setError('');
    try {
      await remove(`/events/${event.id}`);
      setEvents((current) => current.filter((item) => item.id !== event.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to delete event');
    }
  }

  return (
    <main className="dashboard">
      <DashboardHeader />
      <section className="events-section">
        <p className="eyebrow">EVENTLINE MANAGEMENT</p>
        <h1>Admin dashboard</h1>
        {error && <p role="alert" className="error-message">{error}</p>}
        <section className="admin-form-section">
          <h2>{editingId ? 'Edit event' : 'Create event'}</h2>
          <form className="filter-panel" onSubmit={(event) => void saveEvent(event)}>
            <label>
              Event code
              <input value={form.eventCode} onChange={(event) => updateForm('eventCode', event.target.value)} required />
            </label>
            <label>
              Event name
              <input value={form.name} onChange={(event) => updateForm('name', event.target.value)} required />
            </label>
            <label>
              Venue
              <input value={form.venue} onChange={(event) => updateForm('venue', event.target.value)} required />
            </label>
            <label>
              Category
              <select value={form.category} onChange={(event) => updateForm('category', event.target.value)}>
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </label>
            <label>
              Event date and time
              <input
                type="datetime-local"
                value={form.dateTime}
                onChange={(event) => updateForm('dateTime', event.target.value)}
                required
              />
            </label>
            <label>
              Ticket price
              <input type="number" min="0" step="0.01" value={form.ticketPrice} onChange={(event) => updateForm('ticketPrice', event.target.value)} required />
            </label>
            <label>
              Available seats
              <input type="number" min="0" step="1" value={form.availableSeats} onChange={(event) => updateForm('availableSeats', event.target.value)} required />
            </label>
            <button type="submit">{editingId ? 'Save event' : 'Create event'}</button>
            {editingId && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyEventForm);
                }}
              >
                Cancel edit
              </button>
            )}
          </form>
        </section>
        <section className="admin-event-list">
          <h2>Manage events</h2>
          {events.map((event) => (
            <article className="admin-event-row" key={event.id}>
              <div>
                <h3>{event.name}</h3>
                <p>{event.eventCode} · {event.availableSeats} seats available</p>
              </div>
              <div className="admin-actions">
                <button type="button" className="secondary-button" aria-label={`Edit ${event.eventCode}`} onClick={() => editEvent(event)}>
                  Edit
                </button>
                <button type="button" className="danger-button" aria-label={`Delete ${event.eventCode}`} onClick={() => void deleteEvent(event)}>
                  Delete
                </button>
                <label>
                  Seats to add for {event.eventCode}
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={seatCounts[event.id] ?? ''}
                    onChange={(change) => setSeatCounts((current) => ({
                      ...current,
                      [event.id]: change.target.value
                    }))}
                  />
                </label>
                <button type="button" aria-label={`Add seats for ${event.eventCode}`} onClick={() => void addSeats(event.id)}>
                  Add seats
                </button>
              </div>
            </article>
          ))}
        </section>
      </section>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/events" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
      <Route
        path="/bookings"
        element={<ProtectedRoute><MyBookingsPage /></ProtectedRoute>}
      />
      <Route
        path="/admin"
        element={<ProtectedRoute adminOnly><AdminPage /></ProtectedRoute>}
      />
      <Route path="*" element={<Navigate to="/events" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

