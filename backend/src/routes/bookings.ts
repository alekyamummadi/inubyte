import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { cancelBooking, listUserBookings } from '../services/bookings';
import { asyncHandler } from '../utils/asyncHandler';

export const bookingsRouter = Router();

bookingsRouter.use(authenticate);

bookingsRouter.get('/me', asyncHandler(async (request, response) => {
  if (!request.user) {
    response.status(401).json({ error: 'Authentication required' });
    return;
  }

  const bookings = await listUserBookings(request.user.id);
  response.status(200).json(bookings);
}));

bookingsRouter.post('/:id/cancel', asyncHandler(async (request, response) => {
  const id = request.params.id;
  if (typeof id !== 'string') {
    response.status(400).json({ error: 'Booking id is required' });
    return;
  }
  if (!request.user) {
    response.status(401).json({ error: 'Authentication required' });
    return;
  }

  const booking = await cancelBooking(request.user.id, id);
  response.status(200).json(booking);
}));
