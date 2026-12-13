import request from 'supertest';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { app } from '../src/app';

const prisma = new PrismaClient();
const jwtSecret = process.env.JWT_SECRET ?? '';
const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

let adminToken: string;
let userToken: string;

async function seedEvent(overrides: {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: Date;
  ticketPrice?: number;
  availableSeats?: number;
} = {}) {
  return prisma.event.create({
    data: {
      eventCode: overrides.eventCode ?? 'EVT-DEFAULT',
      name: overrides.name ?? 'Default Event',
      venue: overrides.venue ?? 'Main Hall',
      category: overrides.category ?? 'concert',
      dateTime: overrides.dateTime ?? daysFromNow(10),
      ticketPrice: overrides.ticketPrice ?? 50,
      availableSeats: overrides.availableSeats ?? 100
    }
  });
}

describe('Event management API', () => {
  beforeAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const admin = await prisma.user.create({
      data: {
        name: 'Event Admin',
        email: 'event-admin@example.com',
        passwordHash: 'not-used-by-this-suite',
        role: 'ADMIN'
      }
    });
    const user = await prisma.user.create({
      data: {
        name: 'Event User',
        email: 'event-user@example.com',
        passwordHash: 'not-used-by-this-suite',
        role: 'USER'
      }
    });

    adminToken = jwt.sign({ sub: admin.id, role: admin.role }, jwtSecret);
    userToken = jwt.sign({ sub: user.id, role: user.role }, jwtSecret);
  });

  beforeEach(async () => {
    await prisma.event.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/events', () => {
    const newEvent = {
      eventCode: 'EVT-100',
      name: 'Summer Jazz',
      venue: 'Riverside Stage',
      category: 'concert',
      dateTime: daysFromNow(14).toISOString(),
      ticketPrice: 42.5,
      availableSeats: 300
    };

    it('allows an admin to create an event', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(newEvent);

      expect(response.status).toBe(201);
      expect(response.body).toEqual(expect.objectContaining({
        id: expect.any(String),
        eventCode: 'EVT-100',
        name: 'Summer Jazz',
        venue: 'Riverside Stage',
        category: 'concert',
        availableSeats: 300
      }));

      await expect(prisma.event.findUnique({
        where: { eventCode: 'EVT-100' }
      })).resolves.not.toBeNull();
    });

    it('requires authentication', async () => {
      const response = await request(app)
        .post('/api/events')
        .send(newEvent);

      expect(response.status).toBe(401);
    });

    it('rejects a non-admin user', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(newEvent);

      expect(response.status).toBe(403);
    });

    it('rejects a duplicate event code with a clear conflict response', async () => {
      await seedEvent({ eventCode: newEvent.eventCode });

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(newEvent);

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: 'Event code already exists' });
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows an admin to update an event', async () => {
      const event = await seedEvent();

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Event', availableSeats: 250 });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(expect.objectContaining({
        id: event.id,
        name: 'Updated Event',
        availableSeats: 250
      }));
    });

    it('rejects updates from non-admin users', async () => {
      const event = await seedEvent();

      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Unauthorized Update' });

      expect(response.status).toBe(403);
    });

    it('rejects changing an event code to one already in use', async () => {
      const first = await seedEvent({ eventCode: 'EVT-FIRST' });
      const second = await seedEvent({ eventCode: 'EVT-SECOND' });

      const response = await request(app)
        .put(`/api/events/${second.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: first.eventCode });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: 'Event code already exists' });
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows an admin to delete an event', async () => {
      const event = await seedEvent();

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(204);
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toBeNull();
    });

    it('rejects deletion by non-admin users', async () => {
      const event = await seedEvent();

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('GET /api/events', () => {
    it('requires authentication', async () => {
      const response = await request(app).get('/api/events');

      expect(response.status).toBe(401);
    });

    it('lists upcoming events and excludes past events', async () => {
      await seedEvent({ eventCode: 'EVT-FUTURE', dateTime: daysFromNow(1) });
      await seedEvent({ eventCode: 'EVT-PAST', dateTime: daysFromNow(-1) });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.map((event: { eventCode: string }) => event.eventCode))
        .toEqual(['EVT-FUTURE']);
    });
  });

  describe('GET /api/events/search', () => {
    it('filters by name, venue, category, date range, and price range', async () => {
      const indieDate = daysFromNow(5);
      const conferenceDate = daysFromNow(15);
      const sportsDate = daysFromNow(25);
      const pastDate = daysFromNow(-2);

      await seedEvent({
        eventCode: 'EVT-INDIE',
        name: 'Indie Music Night',
        venue: 'Harbor Hall',
        category: 'concert',
        dateTime: indieDate,
        ticketPrice: 25
      });
      await seedEvent({
        eventCode: 'EVT-TECH',
        name: 'Technology Summit',
        venue: 'Harbor Hall',
        category: 'conference',
        dateTime: conferenceDate,
        ticketPrice: 75
      });
      await seedEvent({
        eventCode: 'EVT-SPORT',
        name: 'City Football Final',
        venue: 'Central Stadium',
        category: 'sports',
        dateTime: sportsDate,
        ticketPrice: 125
      });
      await seedEvent({
        eventCode: 'EVT-PAST',
        name: 'Past Theatre Show',
        venue: 'Old Theatre',
        category: 'theatre',
        dateTime: pastDate,
        ticketPrice: 50
      });

      const searches = [
        { query: { name: 'Technology' }, expected: ['EVT-TECH'] },
        { query: { venue: 'Harbor' }, expected: ['EVT-INDIE', 'EVT-TECH'] },
        { query: { category: 'sports' }, expected: ['EVT-SPORT'] },
        {
          query: {
            startDate: daysFromNow(10).toISOString(),
            endDate: daysFromNow(20).toISOString()
          },
          expected: ['EVT-TECH']
        },
        { query: { minPrice: '70', maxPrice: '100' }, expected: ['EVT-TECH'] }
      ];

      for (const search of searches) {
        const response = await request(app)
          .get('/api/events/search')
          .set('Authorization', `Bearer ${userToken}`)
          .query(search.query);

        expect(response.status).toBe(200);
        expect(response.body.map((event: { eventCode: string }) => event.eventCode))
          .toEqual(search.expected);
      }
    });

    it('requires authentication', async () => {
      const response = await request(app)
        .get('/api/events/search')
        .query({ category: 'concert' });

      expect(response.status).toBe(401);
    });
  });
});
