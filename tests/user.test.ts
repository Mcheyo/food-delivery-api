import { api, loginAsAdmin, registerUser, authHeader } from './helpers';
import prisma from '../src/lib/prisma';

describe('User Management (Admin)', () => {
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await loginAsAdmin();
  });

  describe('GET /api/users', () => {
    it('should list users for admin', async () => {
      const res = await api
        .get('/api/users')
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.meta).toBeDefined();
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
    });

    it('should support pagination', async () => {
      const res = await api
        .get('/api/users?page=1&limit=5')
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
      expect(res.body.meta.limit).toBe(5);
    });

    it('should reject non-admin access', async () => {
      const { token } = await registerUser('CUSTOMER');

      const res = await api
        .get('/api/users')
        .set(authHeader(token));

      expect(res.status).toBe(403);
    });

    it('should reject unauthenticated access', async () => {
      const res = await api.get('/api/users');

      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/users', () => {
    it('should allow admin to create user with any role', async () => {
      const res = await api
        .post('/api/users')
        .set(authHeader(adminToken))
        .send({
          email: 'newadmin@test.com',
          password: 'Test1234!',
          name: 'New Admin',
          role: 'ADMIN',
        });

      expect(res.status).toBe(201);
      expect(res.body.role).toBe('ADMIN');
    });

    it('should reject duplicate email', async () => {
      const res = await api
        .post('/api/users')
        .set(authHeader(adminToken))
        .send({
          email: 'newadmin@test.com',
          password: 'Test1234!',
          name: 'Duplicate',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(409);
    });
  });

  describe('GET /api/users/:id', () => {
    it('should get user by id', async () => {
      const { user } = await registerUser('CUSTOMER');

      const res = await api
        .get(`/api/users/${user.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(user.id);
    });

    it('should return 404 for non-existent user', async () => {
      const res = await api
        .get('/api/users/00000000-0000-0000-0000-000000000000')
        .set(authHeader(adminToken));

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/users/:id', () => {
    it('should update user', async () => {
      const { user } = await registerUser('CUSTOMER');

      const res = await api
        .put(`/api/users/${user.id}`)
        .set(authHeader(adminToken))
        .send({ name: 'Updated Name' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Updated Name');
    });
  });

  describe('DELETE /api/users/:id', () => {
    it('should delete a regular user', async () => {
      const { user } = await registerUser('CUSTOMER');

      const res = await api
        .delete(`/api/users/${user.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(204);

      // Verify deleted
      const check = await api
        .get(`/api/users/${user.id}`)
        .set(authHeader(adminToken));

      expect(check.status).toBe(404);
    });

    it('should not delete built-in admin', async () => {
      const admin = await prisma.user.findUnique({
        where: { email: 'admin@fooddelivery.com' },
      });

      const res = await api
        .delete(`/api/users/${admin!.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(403);
    });
  });

  describe('PATCH /api/users/:id/block', () => {
    it('should block a user', async () => {
      const { user } = await registerUser('CUSTOMER');

      const res = await api
        .patch(`/api/users/${user.id}/block`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
      expect(res.body.blocked).toBe(true);
    });

    it('should not block built-in admin', async () => {
      const admin = await prisma.user.findUnique({
        where: { email: 'admin@fooddelivery.com' },
      });

      const res = await api
        .patch(`/api/users/${admin!.id}/block`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(403);
    });

    it('blocked user cannot access authenticated endpoints', async () => {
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

  describe('PATCH /api/users/:id/unblock', () => {
    it('should unblock a user', async () => {
      const { user } = await registerUser('CUSTOMER');

      // Block first
      await api
        .patch(`/api/users/${user.id}/block`)
        .set(authHeader(adminToken));

      // Then unblock
      const res = await api
        .patch(`/api/users/${user.id}/unblock`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
      expect(res.body.blocked).toBe(false);
    });
  });
});
