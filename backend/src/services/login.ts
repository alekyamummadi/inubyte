import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { emailPattern } from './registration';
import { prisma } from '../prisma';

export class LoginError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

export async function loginUser(input: LoginInput) {
  const email = typeof input.email === 'string'
    ? input.email.trim().toLowerCase()
    : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!emailPattern.test(email)) {
    throw new LoginError(400, 'A valid email is required');
  }

  if (!password) {
    throw new LoginError(400, 'Password is required');
  }

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new LoginError(401, 'Invalid email or password');
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET must be configured');
  }

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    secret,
    { expiresIn: '1h' }
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
}
