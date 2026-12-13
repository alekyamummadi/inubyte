import { Router } from 'express';
import { loginUser, LoginError } from '../services/login';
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

authRouter.post('/login', async (request, response) => {
  try {
    const result = await loginUser(request.body ?? {});
    response.status(200).json(result);
  } catch (error) {
    if (error instanceof LoginError) {
      response.status(error.status).json({ error: error.message });
      return;
    }

    throw error;
  }
});
