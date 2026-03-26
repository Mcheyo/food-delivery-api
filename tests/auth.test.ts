import { api, loginAsAdmin, registerUser, authHeader } from './helpers';
import prisma from '../src/lib/prisma';

describe('Auth', () => {
  describe('POST /api/auth/register', () => {
    it('should register a new customer', async () => {
      const res = await api
        .post('/api/auth/register')
        .send({
          email: 'customer1@test.com',
          password: 'Test1234!',
          name: 'Customer One',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(201);
      expect(res.body.user.email).toBe('customer1@test.com');
      expect(res.body.user.role).toBe('CUSTOMER');
      expect(res.body.token).toBeDefined();
      expect(res.body.user.password).toBeUndefined();
    });

    it('should register a new restaurant owner', async () => {
      const res = await api
        .post('/api/auth/register')
        .send({
          email: 'owner1@test.com',
          password: 'Test1234!',
          name: 'Owner One',
          role: 'OWNER',
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('OWNER');
    });

    it('should reject duplicate email', async () => {
      const res = await api
        .post('/api/auth/register')
        .send({
          email: 'customer1@test.com',
          password: 'Test1234!',
          name: 'Duplicate',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(409);
    });

    it('should reject registration with ADMIN role', async () => {
      const res = await api
        .post('/api/auth/register')
        .send({
          email: 'sneaky@test.com',
          password: 'Test1234!',
          name: 'Sneaky',
          role: 'ADMIN',
        });

      expect(res.status).toBe(400);
    });

    it('should reject weak password', async () => {
      const res = await api
        .post('/api/auth/register')
        .send({
          email: 'weak@test.com',
          password: '123',
          name: 'Weak',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(400);
    });

    it('should reject invalid email', async () => {
      const res = await api
        .post('/api/auth/register')
        .send({
          email: 'not-an-email',
          password: 'Test1234!',
          name: 'Bad Email',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const res = await api
        .post('/api/auth/login')
        .send({ email: 'customer1@test.com', password: 'Test1234!' });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('customer1@test.com');
    });

    it('should reject invalid password', async () => {
      const res = await api
        .post('/api/auth/login')
        .send({ email: 'customer1@test.com', password: 'WrongPass!' });

      expect(res.status).toBe(401);
    });

    it('should reject non-existent email', async () => {
      const res = await api
        .post('/api/auth/login')
        .send({ email: 'nobody@test.com', password: 'Test1234!' });

      expect(res.status).toBe(401);
    });

    it('should reject blocked user login', async () => {
      // Block the customer
      await prisma.user.updateMany({
        where: { email: 'customer1@test.com' },
        data: { blocked: true },
      });

      const res = await api
        .post('/api/auth/login')
        .send({ email: 'customer1@test.com', password: 'Test1234!' });

      expect(res.status).toBe(403);

      // Unblock for other tests
      await prisma.user.updateMany({
        where: { email: 'customer1@test.com' },
        data: { blocked: false },
      });
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return current user profile', async () => {
      const { token } = await registerUser('CUSTOMER');

      const res = await api
        .get('/api/auth/me')
        .set(authHeader(token));

      expect(res.status).toBe(200);
      expect(res.body.email).toBeDefined();
      expect(res.body.role).toBe('CUSTOMER');
    });

    it('should reject request without token', async () => {
      const res = await api.get('/api/auth/me');

      expect(res.status).toBe(401);
    });

    it('should reject invalid token', async () => {
      const res = await api
        .get('/api/auth/me')
        .set(authHeader('invalid-token'));

      expect(res.status).toBe(401);
    });

    it('should reject blocked user', async () => {
      const { token, user } = await registerUser('CUSTOMER');

      await prisma.user.update({
        where: { id: user.id },
        data: { blocked: true },
      });

      const res = await api
        .get('/api/auth/me')
        .set(authHeader(token));

      expect(res.status).toBe(403);
    });
  });
});
