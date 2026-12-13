import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';

export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class RegistrationError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export interface RegistrationInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
}

export async function registerUser(input: RegistrationInput) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string'
    ? input.email.trim().toLowerCase()
    : '';
  const password = typeof input.password === 'string'
    ? input.password
    : '';

  if (!name) {
    throw new RegistrationError(400, 'Name is required');
  }

  if (!emailPattern.test(email)) {
    throw new RegistrationError(400, 'A valid email is required');
  }

  if (password.length < 8) {
    throw new RegistrationError(400, 'Password must be at least 8 characters');
  }

  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    throw new RegistrationError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: 'USER'
      }
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new RegistrationError(409, 'Email is already registered');
    }

    throw error;
  }
}
