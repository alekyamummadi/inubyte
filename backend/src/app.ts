import express from 'express';
import { authRouter } from './routes/auth';
import { eventsRouter } from './routes/events';
import { BookingServiceError } from './services/bookings';
import { EventServiceError } from './services/events';

export const app = express();

app.use(express.json());
app.use('/api/auth', authRouter);
app.use('/api/events', eventsRouter);

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof EventServiceError || error instanceof BookingServiceError) {
    response.status(error.status).json({ error: error.message });
    return;
  }

  console.error(error);
  response.status(500).json({ error: 'Internal server error' });
});
