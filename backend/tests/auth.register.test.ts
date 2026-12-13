import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { app } from '../src/app';

const prisma = new PrismaClient();

describe('POST /api/auth/register', () => {
  beforeAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('registers a user and returns the public user profile', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'StrongPass123!'
      });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER'
    });
    expect(response.body.password).toBeUndefined();
    expect(response.body.passwordHash).toBeUndefined();

    const storedUser = await prisma.user.findUnique({
      where: { email: 'ada@example.com' }
    });

    expect(storedUser).not.toBeNull();
    expect(storedUser?.passwordHash).not.toBe('StrongPass123!');
  });

  it('normalizes the email and rejects duplicate registrations', async () => {
    const first = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Grace Hopper',
        email: 'Grace@Example.com',
        password: 'Compiler123!'
      });

    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Grace Hopper',
        email: 'grace@example.com',
        password: 'AnotherPass123!'
      });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toEqual({
      error: 'Email is already registered'
    });
  });

  it.each([
    {
      name: 'missing name',
      body: { email: 'missing-name@example.com', password: 'StrongPass123!' }
    },
    {
      name: 'blank name',
      body: { name: '   ', email: 'blank-name@example.com', password: 'StrongPass123!' }
    },
    {
      name: 'invalid email',
      body: { name: 'Invalid Email', email: 'not-an-email', password: 'StrongPass123!' }
    },
    {
      name: 'missing password',
      body: { name: 'Missing Password', email: 'missing-password@example.com' }
    },
    {
      name: 'short password',
      body: { name: 'Short Password', email: 'short-password@example.com', password: 'short' }
    }
  ])('rejects $name', async ({ body }) => {
    const response = await request(app)
      .post('/api/auth/register')
      .send(body);

    expect(response.status).toBe(400);
  });

  it('does not allow a client to assign the ADMIN role', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Regular User',
        email: 'regular@example.com',
        password: 'StrongPass123!',
        role: 'ADMIN'
      });

    expect(response.status).toBe(201);
    expect(response.body.role).toBe('USER');
  });
});
