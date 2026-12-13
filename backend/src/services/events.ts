import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';

export class EventServiceError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

interface EventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  availableSeats?: unknown;
}

interface EventSearchInput {
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  minPrice?: unknown;
  maxPrice?: unknown;
}

function requiredText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new EventServiceError(400, `${field} is required`);
  }
  return value.trim();
}

function validDate(value: unknown): Date {
  const date = typeof value === 'string' || value instanceof Date
    ? new Date(value)
    : new Date(Number.NaN);

  if (Number.isNaN(date.getTime())) {
    throw new EventServiceError(400, 'A valid dateTime is required');
  }
  return date;
}

function validPrice(value: unknown): number {
  const price = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(price) || price < 0) {
    throw new EventServiceError(400, 'ticketPrice must be a non-negative number');
  }
  return price;
}

function validSeatCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new EventServiceError(400, 'availableSeats must be a non-negative integer');
  }
  return value;
}

function isDuplicateCode(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function duplicateCodeError(): EventServiceError {
  return new EventServiceError(409, 'Event code already exists');
}

function eventData(input: EventInput) {
  return {
    eventCode: requiredText(input.eventCode, 'eventCode'),
    name: requiredText(input.name, 'name'),
    venue: requiredText(input.venue, 'venue'),
    category: requiredText(input.category, 'category'),
    dateTime: validDate(input.dateTime),
    ticketPrice: validPrice(input.ticketPrice),
    availableSeats: validSeatCount(input.availableSeats)
  };
}

export async function createEvent(input: EventInput) {
  try {
    return await prisma.event.create({ data: eventData(input) });
  } catch (error) {
    if (isDuplicateCode(error)) {
      throw duplicateCodeError();
    }
    throw error;
  }
}

export async function updateEvent(id: string, input: EventInput) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new EventServiceError(404, 'Event not found');
  }

  const data: Prisma.EventUpdateInput = {};
  if (input.eventCode !== undefined) data.eventCode = requiredText(input.eventCode, 'eventCode');
  if (input.name !== undefined) data.name = requiredText(input.name, 'name');
  if (input.venue !== undefined) data.venue = requiredText(input.venue, 'venue');
  if (input.category !== undefined) data.category = requiredText(input.category, 'category');
  if (input.dateTime !== undefined) data.dateTime = validDate(input.dateTime);
  if (input.ticketPrice !== undefined) data.ticketPrice = validPrice(input.ticketPrice);
  if (input.availableSeats !== undefined) data.availableSeats = validSeatCount(input.availableSeats);

  if (Object.keys(data).length === 0) {
    throw new EventServiceError(400, 'At least one event field is required');
  }

  try {
    return await prisma.event.update({ where: { id }, data });
  } catch (error) {
    if (isDuplicateCode(error)) {
      throw duplicateCodeError();
    }
    throw error;
  }
}

export async function deleteEvent(id: string): Promise<void> {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new EventServiceError(404, 'Event not found');
  }
  await prisma.event.delete({ where: { id } });
}

export async function listUpcomingEvents() {
  return prisma.event.findMany({
    where: { dateTime: { gt: new Date() } },
    orderBy: { dateTime: 'asc' }
  });
}

function optionalText(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.trim() === '') {
    throw new EventServiceError(400, `${field} must be a non-empty string`);
  }
  return value.trim();
}

function optionalDate(value: unknown, field: string): Date | undefined {
  if (value === undefined) return undefined;
  const date = validDate(value);
  if (date.getTime() <= 0) {
    throw new EventServiceError(400, `${field} is invalid`);
  }
  return date;
}

function optionalPrice(value: unknown, field: string): number | undefined {
  if (value === undefined) return undefined;
  const price = typeof value === 'string' && value.trim() !== ''
    ? Number(value)
    : Number.NaN;
  if (!Number.isFinite(price) || price < 0) {
    throw new EventServiceError(400, `${field} must be a non-negative number`);
  }
  return price;
}

export async function searchEvents(input: EventSearchInput) {
  const name = optionalText(input.name, 'name');
  const venue = optionalText(input.venue, 'venue');
  const category = optionalText(input.category, 'category');
  const startDate = optionalDate(input.startDate, 'startDate');
  const endDate = optionalDate(input.endDate, 'endDate');
  const minPrice = optionalPrice(input.minPrice, 'minPrice');
  const maxPrice = optionalPrice(input.maxPrice, 'maxPrice');

  if (startDate && endDate && startDate > endDate) {
    throw new EventServiceError(400, 'startDate must be before endDate');
  }
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new EventServiceError(400, 'minPrice must not exceed maxPrice');
  }

  return prisma.event.findMany({
    where: {
      dateTime: {
        gt: new Date(),
        ...(startDate ? { gte: startDate } : {}),
        ...(endDate ? { lte: endDate } : {})
      },
      ...(name ? { name: { contains: name } } : {}),
      ...(venue ? { venue: { contains: venue } } : {}),
      ...(category ? { category: { equals: category } } : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
          ticketPrice: {
            ...(minPrice !== undefined ? { gte: minPrice } : {}),
            ...(maxPrice !== undefined ? { lte: maxPrice } : {})
          }
        }
        : {})
    },
    orderBy: { dateTime: 'asc' }
  });
}
