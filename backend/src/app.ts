import express from 'express';
import { authRouter } from './routes/auth';
import { bookingsRouter } from './routes/bookings';
import { eventsRouter } from './routes/events';
import { HttpError } from './utils/httpError';

export const app = express();

app.use(express.json());
app.get('/api/health', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});
app.use('/api/auth', authRouter);
app.use('/api/events', eventsRouter);
app.use('/api/bookings', bookingsRouter);

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
    return;
  }

  console.error(error);
  response.status(500).json({ error: 'Internal server error' });
});
