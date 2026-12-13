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
  dateTime?: Date;
  ticketPrice?: number;
  availableSeats?: number;
} = {}) {
  return prisma.event.create({
    data: {
      eventCode: `BOOK-${Date.now()}-${Math.random()}`,
      name: 'Booking Test Event',
      venue: 'Test Venue',
      category: 'concert',
      dateTime: overrides.dateTime ?? daysFromNow(10),
      ticketPrice: overrides.ticketPrice ?? 40,
      availableSeats: overrides.availableSeats ?? 10
    }
  });
}

describe('Ticket booking and admin seat addition', () => {
  beforeAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const admin = await prisma.user.create({
      data: {
        name: 'Booking Admin',
        email: 'booking-admin@example.com',
        passwordHash: 'not-used-by-this-suite',
        role: 'ADMIN'
      }
    });
    const user = await prisma.user.create({
      data: {
        name: 'Booking User',
        email: 'booking-user@example.com',
        passwordHash: 'not-used-by-this-suite',
        role: 'USER'
      }
    });

    adminToken = jwt.sign({ sub: admin.id, role: admin.role }, jwtSecret);
    userToken = jwt.sign({ sub: user.id, role: user.role }, jwtSecret);
  });

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    it('creates a booking, locks the price, and decrements available seats', async () => {
      const event = await seedEvent({ ticketPrice: 42.5, availableSeats: 10 });

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(201);
      expect(response.body).toEqual(expect.objectContaining({
        ticketsCount: 2,
        status: 'confirmed'
      }));
      expect(Number(response.body.totalPrice)).toBe(85);

      const storedBooking = await prisma.booking.findUnique({
        where: { id: response.body.id }
      });
      await prisma.event.update({
        where: { id: event.id },
        data: { ticketPrice: 100 }
      });
      const updatedBooking = await prisma.booking.findUnique({
        where: { id: response.body.id }
      });
      const updatedEvent = await prisma.event.findUnique({
        where: { id: event.id }
      });

      expect(Number(storedBooking?.totalPrice)).toBe(85);
      expect(Number(updatedBooking?.totalPrice)).toBe(85);
      expect(updatedEvent?.availableSeats).toBe(8);
    });

    it.each([
      { description: 'zero tickets', tickets: 0 },
      { description: 'negative tickets', tickets: -1 },
      { description: 'a fractional ticket count', tickets: 1.5 },
      { description: 'more tickets than available seats', tickets: 6 }
    ])('rejects $description without changing seats', async ({ tickets }) => {
      const event = await seedEvent({ availableSeats: 5 });

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets });

      expect(response.status).toBe(400);
      expect(response.body.error).toEqual(expect.any(String));
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toEqual(expect.objectContaining({ availableSeats: 5 }));
      await expect(prisma.booking.count({ where: { eventId: event.id } })).resolves.toBe(0);
    });

    it('rejects bookings for past events without changing seats', async () => {
      const event = await seedEvent({
        dateTime: daysFromNow(-1),
        availableSeats: 5
      });

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(400);
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toEqual(expect.objectContaining({ availableSeats: 5 }));
      await expect(prisma.booking.count({ where: { eventId: event.id } })).resolves.toBe(0);
    });

    it('prevents concurrent requests from overselling the remaining seats', async () => {
      const event = await seedEvent({ availableSeats: 3 });
      const bookTwo = () => request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      const responses = await Promise.all([bookTwo(), bookTwo()]);
      const statuses = responses.map((response) => response.status).sort();

      expect(statuses).toEqual([201, 400]);
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toEqual(expect.objectContaining({ availableSeats: 1 }));
      await expect(prisma.booking.count({ where: { eventId: event.id } })).resolves.toBe(1);
    });

    it('returns not found for an unknown event', async () => {
      const response = await request(app)
        .post('/api/events/missing-event/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows an admin to add seats', async () => {
      const event = await seedEvent({ availableSeats: 20 });

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(200);
      expect(response.body.availableSeats).toBe(70);
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toEqual(expect.objectContaining({ availableSeats: 70 }));
    });

    it('requires authentication', async () => {
      const event = await seedEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .send({ seats: 50 });

      expect(response.status).toBe(401);
    });

    it('rejects seat additions by non-admin users', async () => {
      const event = await seedEvent();

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(403);
    });

    it.each([
      { description: 'zero seats', seats: 0 },
      { description: 'negative seats', seats: -2 },
      { description: 'a fractional seat count', seats: 1.5 }
    ])('rejects $description without changing seats', async ({ seats }) => {
      const event = await seedEvent({ availableSeats: 20 });

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats });

      expect(response.status).toBe(400);
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toEqual(expect.objectContaining({ availableSeats: 20 }));
    });

    it('returns not found for an unknown event', async () => {
      const response = await request(app)
        .post('/api/events/missing-event/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(404);
    });
  });
});
