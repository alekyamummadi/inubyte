import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/authenticate';
import { addEventSeats, bookTickets } from '../services/bookings';
import { asyncHandler } from '../utils/asyncHandler';
import {
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent
} from '../services/events';

export const eventsRouter = Router();

eventsRouter.use(authenticate);

eventsRouter.get('/search', asyncHandler(async (request, response) => {
  const events = await searchEvents(request.query);
  response.status(200).json(events);
}));

eventsRouter.get('/', asyncHandler(async (_request, response) => {
  const events = await listUpcomingEvents();
  response.status(200).json(events);
}));

eventsRouter.post('/', requireAdmin, asyncHandler(async (request, response) => {
  const event = await createEvent(request.body ?? {});
  response.status(201).json(event);
}));

eventsRouter.put('/:id', requireAdmin, asyncHandler(async (request, response) => {
  const { id } = request.params;
  if (typeof id !== 'string') {
    response.status(400).json({ error: 'Event id is required' });
    return;
  }
  const event = await updateEvent(id, request.body ?? {});
  response.status(200).json(event);
}));

eventsRouter.delete('/:id', requireAdmin, asyncHandler(async (request, response) => {
  const { id } = request.params;
  if (typeof id !== 'string') {
    response.status(400).json({ error: 'Event id is required' });
    return;
  }
  await deleteEvent(id);
  response.status(204).end();
}));

eventsRouter.post('/:id/book', asyncHandler(async (request, response) => {
  const { id } = request.params;
  if (typeof id !== 'string') {
    response.status(400).json({ error: 'Event id is required' });
    return;
  }
  if (!request.user) {
    response.status(401).json({ error: 'Authentication required' });
    return;
  }

  const booking = await bookTickets(request.user.id, id, request.body?.tickets);
  response.status(201).json(booking);
}));

eventsRouter.post('/:id/add-seats', requireAdmin, asyncHandler(async (request, response) => {
  const { id } = request.params;
  if (typeof id !== 'string') {
    response.status(400).json({ error: 'Event id is required' });
    return;
  }

  const event = await addEventSeats(id, request.body?.seats);
  response.status(200).json(event);
}));
