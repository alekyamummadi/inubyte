import { prisma } from '../prisma';

export class BookingServiceError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

function positiveInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new BookingServiceError(400, `${field} must be a positive integer`);
  }
  return value;
}

export async function bookTickets(userId: string, eventId: string, ticketInput: unknown) {
  const tickets = positiveInteger(ticketInput, 'tickets');

  return prisma.$transaction(async (transaction) => {
    const now = new Date();
    const seatUpdate = await transaction.event.updateMany({
      where: {
        id: eventId,
        dateTime: { gt: now },
        availableSeats: { gte: tickets }
      },
      data: {
        availableSeats: { decrement: tickets }
      }
    });

    if (seatUpdate.count === 0) {
      const event = await transaction.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new BookingServiceError(404, 'Event not found');
      }
      if (event.dateTime <= now) {
        throw new BookingServiceError(400, 'Past events cannot be booked');
      }
      throw new BookingServiceError(400, 'Not enough available seats');
    }

    const event = await transaction.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new BookingServiceError(404, 'Event not found');
    }

    return transaction.booking.create({
      data: {
        userId,
        eventId,
        ticketsCount: tickets,
        totalPrice: event.ticketPrice.mul(tickets),
        status: 'confirmed'
      }
    });
  });
}

export async function addEventSeats(eventId: string, seatInput: unknown) {
  const seats = positiveInteger(seatInput, 'seats');
  const result = await prisma.event.updateMany({
    where: { id: eventId },
    data: { availableSeats: { increment: seats } }
  });

  if (result.count === 0) {
    throw new BookingServiceError(404, 'Event not found');
  }

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) {
    throw new BookingServiceError(404, 'Event not found');
  }

  return event;
}

export async function listUserBookings(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { bookedAt: 'desc' }
  });
}

export async function cancelBooking(userId: string, bookingId: string) {
  return prisma.$transaction(async (transaction) => {
    const booking = await transaction.booking.findUnique({
      where: { id: bookingId },
      include: { event: true }
    });

    if (!booking) {
      throw new BookingServiceError(404, 'Booking not found');
    }
    if (booking.userId !== userId) {
      throw new BookingServiceError(403, 'Only the booking owner can cancel it');
    }
    if (booking.status !== 'confirmed') {
      throw new BookingServiceError(400, 'Booking has already been cancelled');
    }
    if (booking.event.dateTime <= new Date()) {
      throw new BookingServiceError(400, 'Past events cannot be cancelled');
    }

    const cancelled = await transaction.booking.updateMany({
      where: {
        id: bookingId,
        userId,
        status: 'confirmed'
      },
      data: { status: 'cancelled' }
    });

    if (cancelled.count === 0) {
      throw new BookingServiceError(400, 'Booking has already been cancelled');
    }

    await transaction.event.update({
      where: { id: booking.eventId },
      data: { availableSeats: { increment: booking.ticketsCount } }
    });

    return transaction.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: { event: true }
    });
  });
}
