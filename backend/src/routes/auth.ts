import { Router } from 'express';
import { registerUser, RegistrationError } from '../services/registration';

export const authRouter = Router();

authRouter.post('/register', async (request, response) => {
  try {
    const user = await registerUser(request.body ?? {});
    response.status(201).json(user);
  } catch (error) {
    if (error instanceof RegistrationError) {
      response.status(error.status).json({ error: error.message });
      return;
    }

    throw error;
  }
});
