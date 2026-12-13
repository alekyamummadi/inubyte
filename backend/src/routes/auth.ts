import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../prisma';

export const authRouter = Router();

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

authRouter.post('/register', async (request, response) => {
  const name = typeof request.body?.name === 'string' ? request.body.name.trim() : '';
  const email = typeof request.body?.email === 'string'
    ? request.body.email.trim().toLowerCase()
    : '';
  const password = typeof request.body?.password === 'string'
    ? request.body.password
    : '';

  if (!name) {
    response.status(400).json({ error: 'Name is required' });
    return;
  }

  if (!emailPattern.test(email)) {
    response.status(400).json({ error: 'A valid email is required' });
    return;
  }

  if (password.length < 8) {
    response.status(400).json({ error: 'Password must be at least 8 characters' });
    return;
  }

  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    response.status(409).json({ error: 'Email is already registered' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: 'USER'
    }
  });

  response.status(201).json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  });
});
