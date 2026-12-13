import { FormEvent, useEffect, useState } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate
} from 'react-router-dom';
import { ApiError, get } from './api/client';
import { AuthProvider, useAuth, UserProfile } from './auth/AuthContext';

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

function EventCard({ event }: { event: EventItem }) {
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
      </div>
    </article>
  );
}

function EventsPage() {
  const { user, logout } = useAuth();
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

  async function loadEvents(path = '/events') {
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
  }

  useEffect(() => {
    void loadEvents();
  }, []);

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

  return (
    <main className="dashboard">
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
            {events.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        ) : (
          <p className="empty-state">No events match your search yet.</p>
        )}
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
        element={<ProtectedRoute><h1>My bookings</h1></ProtectedRoute>}
      />
      <Route
        path="/admin"
        element={<ProtectedRoute adminOnly><h1>Admin dashboard</h1></ProtectedRoute>}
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

export function SessionRouter() {
  return <App />;
}
