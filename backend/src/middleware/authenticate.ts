import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';

type UserRole = 'USER' | 'ADMIN';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: UserRole;
      };
    }
  }
}

export function authenticate(request: Request, response: Response, next: NextFunction) {
  const authorization = request.header('authorization');
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : '';

  if (!token) {
    response.status(401).json({ error: 'Authentication required' });
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    next(new Error('JWT_SECRET must be configured'));
    return;
  }

  try {
    const payload = jwt.verify(token, secret);
    if (
      typeof payload === 'string'
      || typeof payload.sub !== 'string'
      || (payload.role !== 'USER' && payload.role !== 'ADMIN')
    ) {
      response.status(401).json({ error: 'Invalid authentication token' });
      return;
    }

    request.user = {
      id: payload.sub,
      role: payload.role
    };
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      response.status(401).json({ error: 'Invalid authentication token' });
      return;
    }

    next(error);
  }
}

export function requireAdmin(request: Request, response: Response, next: NextFunction) {
  if (request.user?.role !== 'ADMIN') {
    response.status(403).json({ error: 'Admin access required' });
    return;
  }

  next();
}

export type AuthenticatedTokenPayload = JwtPayload & {
  sub: string;
  role: UserRole;
};
