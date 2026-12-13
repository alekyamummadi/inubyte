import request from 'supertest';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { app } from '../src/app';

const prisma = new PrismaClient();
const jwtSecret = process.env.JWT_SECRET ?? '';
const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

let ownerId: string;
let otherUserId: string;
let ownerToken: string;
let otherUserToken: string;

async function seedBooking(options: {
  userId?: string;
  eventDate?: Date;
} = {}) {
  const event = await prisma.event.create({
    data: {
      eventCode: `CANCEL-${Date.now()}-${Math.random()}`,
      name: 'Cancellation Test Event',
      venue: 'Test Venue',
      category: 'concert',
      dateTime: options.eventDate ?? daysFromNow(10),
      ticketPrice: 30,
      availableSeats: 8
    }
  });

  return {
    event,
    booking: await prisma.booking.create({
      data: {
        userId: options.userId ?? ownerId,
        eventId: event.id,
        ticketsCount: 2,
        totalPrice: 60,
        status: 'confirmed'
      }
    })
  };
}

describe('My bookings and cancellation API', () => {
  beforeAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const owner = await prisma.user.create({
      data: {
        name: 'Booking Owner',
        email: 'booking-owner@example.com',
        passwordHash: 'not-used-by-this-suite',
        role: 'USER'
      }
    });
    const otherUser = await prisma.user.create({
      data: {
        name: 'Another User',
        email: 'another-user@example.com',
        passwordHash: 'not-used-by-this-suite',
        role: 'USER'
      }
    });

    ownerId = owner.id;
    otherUserId = otherUser.id;
    ownerToken = jwt.sign({ sub: owner.id, role: owner.role }, jwtSecret);
    otherUserToken = jwt.sign({ sub: otherUser.id, role: otherUser.role }, jwtSecret);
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

  describe('GET /api/bookings/me', () => {
    it("returns only the authenticated user's bookings", async () => {
      const mine = await seedBooking({ userId: ownerId });
      const theirs = await seedBooking({ userId: otherUserId });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.map((booking: { id: string }) => booking.id))
        .toEqual([mine.booking.id]);
      expect(response.body[0]).toEqual(expect.objectContaining({
        eventId: mine.event.id,
        ticketsCount: 2,
        status: 'confirmed'
      }));
      expect(response.body.map((booking: { id: string }) => booking.id))
        .not.toContain(theirs.booking.id);
    });

    it('requires authentication', async () => {
      const response = await request(app).get('/api/bookings/me');

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels the owner’s future booking and restores its seats', async () => {
      const { event, booking } = await seedBooking();

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('cancelled');

      const [storedBooking, updatedEvent] = await Promise.all([
        prisma.booking.findUnique({ where: { id: booking.id } }),
        prisma.event.findUnique({ where: { id: event.id } })
      ]);
      expect(storedBooking?.status).toBe('cancelled');
      expect(updatedEvent?.availableSeats).toBe(10);
    });

    it('rejects cancellation by a different user without changing booking or seats', async () => {
      const { event, booking } = await seedBooking({ userId: ownerId });

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);

      expect(response.status).toBe(403);
      await expect(prisma.booking.findUnique({
        where: { id: booking.id }
      })).resolves.toEqual(expect.objectContaining({ status: 'confirmed' }));
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toEqual(expect.objectContaining({ availableSeats: 8 }));
    });

    it('rejects cancellation after the event date without changing booking or seats', async () => {
      const { event, booking } = await seedBooking({
        eventDate: daysFromNow(-1)
      });

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(response.status).toBe(400);
      await expect(prisma.booking.findUnique({
        where: { id: booking.id }
      })).resolves.toEqual(expect.objectContaining({ status: 'confirmed' }));
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toEqual(expect.objectContaining({ availableSeats: 8 }));
    });

    it('rejects a second cancellation without restoring seats twice', async () => {
      const { event, booking } = await seedBooking();

      const firstResponse = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`);
      const secondResponse = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(firstResponse.status).toBe(200);
      expect(secondResponse.status).toBe(400);
      await expect(prisma.event.findUnique({
        where: { id: event.id }
      })).resolves.toEqual(expect.objectContaining({ availableSeats: 10 }));
    });

    it('requires authentication', async () => {
      const { booking } = await seedBooking();

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`);

      expect(response.status).toBe(401);
    });

    it('returns not found for an unknown booking', async () => {
      const response = await request(app)
        .post('/api/bookings/missing-booking/cancel')
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(response.status).toBe(404);
    });
  });
});
