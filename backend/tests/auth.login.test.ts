import request from 'supertest';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { app } from '../src/app';

const prisma = new PrismaClient();

describe('POST /api/auth/login', () => {
  beforeAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.user.deleteMany();

    await prisma.user.create({
      data: {
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        passwordHash: await bcrypt.hash('Alekya@13752', 12),
        role: 'USER'
      }
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('logs in a registered user and returns a JWT', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'ada@example.com',
        password: 'Alekya@13752'
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      token: expect.any(String),
      user: {
        id: expect.any(String),
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'USER'
      }
    });
    expect(response.body.token.split('.')).toHaveLength(3);
  });

  it('normalizes the email before login', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: ' ADA@EXAMPLE.COM ',
        password: 'Alekya@13752'
      });

    expect(response.status).toBe(200);
  });

  it.each([
    {
      name: 'missing email',
      body: { password: 'Alekya@13752' }
    },
    {
      name: 'invalid email',
      body: { email: 'not-an-email', password: 'Alekya@13752' }
    },
    {
      name: 'missing password',
      body: { email: 'ada@example.com' }
    }
  ])('rejects $name', async ({ body }) => {
    const response = await request(app)
      .post('/api/auth/login')
      .send(body);

    expect(response.status).toBe(400);
  });

  it('rejects an unknown email', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'unknown@example.com',
        password: 'Alekya@13752'
      });

    expect(response.status).toBe(401);
  });

  it('rejects an incorrect password', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'ada@example.com',
        password: 'WrongPassword123!'
      });

    expect(response.status).toBe(401);
  });
});
