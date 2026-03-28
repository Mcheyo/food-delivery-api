import { api, loginAsAdmin, registerUser, authHeader } from './helpers';
import prisma from '../src/lib/prisma';

describe('Admin Comprehensive', () => {
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await loginAsAdmin();
  });

  describe('Admin creates users with any role', () => {
    it('should create a customer', async () => {
      const res = await api
        .post('/api/users')
        .set(authHeader(adminToken))
        .send({
          email: 'admin-created-customer@test.com',
          password: 'Test1234!',
          name: 'Admin Customer',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(201);
      expect(res.body.role).toBe('CUSTOMER');
    });

    it('should create an owner', async () => {
      const res = await api
        .post('/api/users')
        .set(authHeader(adminToken))
        .send({
          email: 'admin-created-owner@test.com',
          password: 'Test1234!',
          name: 'Admin Owner',
          role: 'OWNER',
        });

      expect(res.status).toBe(201);
      expect(res.body.role).toBe('OWNER');
    });

    it('should create another admin', async () => {
      const res = await api
        .post('/api/users')
        .set(authHeader(adminToken))
        .send({
          email: 'admin-created-admin@test.com',
          password: 'Test1234!',
          name: 'Admin Admin',
          role: 'ADMIN',
        });

      expect(res.status).toBe(201);
      expect(res.body.role).toBe('ADMIN');
    });
  });

  describe('Admin CRUD on restaurants', () => {
    let ownerToken: string;
    let restaurantId: string;

    beforeAll(async () => {
      const owner = await registerUser('OWNER');
      ownerToken = owner.token;

      const res = await api
        .post('/api/restaurants')
        .set(authHeader(ownerToken))
        .send({ name: 'Owner Restaurant', description: 'Owned by someone else' });
      restaurantId = res.body.id;
    });

    it('should allow admin to update any restaurant', async () => {
      const res = await api
        .put(`/api/restaurants/${restaurantId}`)
        .set(authHeader(adminToken))
        .send({ name: 'Admin Renamed Restaurant' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Admin Renamed Restaurant');
    });

    it('should allow admin to delete any restaurant', async () => {
      // Create another to delete
      const createRes = await api
        .post('/api/restaurants')
        .set(authHeader(ownerToken))
        .send({ name: 'Admin Delete Target' });

      const res = await api
        .delete(`/api/restaurants/${createRes.body.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(204);
    });
  });

  describe('Admin CRUD on meals', () => {
    let ownerToken: string;
    let restaurantId: string;
    let mealId: string;

    beforeAll(async () => {
      const owner = await registerUser('OWNER');
      ownerToken = owner.token;

      const restRes = await api
        .post('/api/restaurants')
        .set(authHeader(ownerToken))
        .send({ name: 'Meal Admin Test Restaurant' });
      restaurantId = restRes.body.id;

      const mealRes = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(ownerToken))
        .send({ name: 'Original Meal', price: 10.00 });
      mealId = mealRes.body.id;
    });

    it('should allow admin to add meal to any restaurant', async () => {
      const res = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(adminToken))
        .send({ name: 'Admin Added Meal', price: 15.00 });

      expect(res.status).toBe(201);
    });

    it('should allow admin to update any meal', async () => {
      const res = await api
        .put(`/api/meals/${mealId}`)
        .set(authHeader(adminToken))
        .send({ name: 'Admin Updated Meal', price: 20.00 });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Admin Updated Meal');
    });

    it('should allow admin to delete any meal', async () => {
      const createRes = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(ownerToken))
        .send({ name: 'To Be Deleted By Admin', price: 5.00 });

      const res = await api
        .delete(`/api/meals/${createRes.body.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(204);
    });
  });

  describe('Blocking effects', () => {
    it('blocked owner cannot create restaurants', async () => {
      const owner = await registerUser('OWNER');

      await prisma.user.update({
        where: { id: owner.user.id },
        data: { blocked: true },
      });

      const res = await api
        .post('/api/restaurants')
        .set(authHeader(owner.token))
        .send({ name: 'Blocked Restaurant' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Account is blocked');
    });

    it('blocked customer cannot place orders', async () => {
      // Set up a restaurant with a meal first
      const owner = await registerUser('OWNER');
      const restRes = await api
        .post('/api/restaurants')
        .set(authHeader(owner.token))
        .send({ name: 'Block Test Restaurant' });

      const mealRes = await api
        .post(`/api/restaurants/${restRes.body.id}/meals`)
        .set(authHeader(owner.token))
        .send({ name: 'Block Test Meal', price: 10.00 });

      const customer = await registerUser('CUSTOMER');

      await prisma.user.update({
        where: { id: customer.user.id },
        data: { blocked: true },
      });

      const res = await api
        .post('/api/orders')
        .set(authHeader(customer.token))
        .send({
          restaurantId: restRes.body.id,
          items: [{ mealId: mealRes.body.id, quantity: 1 }],
        });

      expect(res.status).toBe(403);
    });

    it('blocked owner restaurants are still visible', async () => {
      const owner = await registerUser('OWNER');

      const restRes = await api
        .post('/api/restaurants')
        .set(authHeader(owner.token))
        .send({ name: 'Visible After Block' });

      await prisma.user.update({
        where: { id: owner.user.id },
        data: { blocked: true },
      });

      // Restaurant should still be publicly visible
      const res = await api.get(`/api/restaurants/${restRes.body.id}`);
      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Visible After Block');
    });
  });

  describe('Built-in admin protection', () => {
    it('cannot delete built-in admin', async () => {
      const admin = await prisma.user.findUnique({
        where: { email: 'admin@fooddelivery.com' },
      });

      const res = await api
        .delete(`/api/users/${admin!.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Cannot delete built-in admin account');
    });

    it('cannot block built-in admin', async () => {
      const admin = await prisma.user.findUnique({
        where: { email: 'admin@fooddelivery.com' },
      });

      const res = await api
        .patch(`/api/users/${admin!.id}/block`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Cannot block built-in admin account');
    });

    it('can update built-in admin name', async () => {
      const admin = await prisma.user.findUnique({
        where: { email: 'admin@fooddelivery.com' },
      });

      const res = await api
        .put(`/api/users/${admin!.id}`)
        .set(authHeader(adminToken))
        .send({ name: 'Updated System Admin' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Updated System Admin');
    });
  });

  describe('Edge cases', () => {
    it('should reject negative tip', async () => {
      const owner = await registerUser('OWNER');
      const restRes = await api
        .post('/api/restaurants')
        .set(authHeader(owner.token))
        .send({ name: 'Tip Test' });

      const mealRes = await api
        .post(`/api/restaurants/${restRes.body.id}/meals`)
        .set(authHeader(owner.token))
        .send({ name: 'Tip Meal', price: 10.00 });

      const customer = await registerUser('CUSTOMER');

      const res = await api
        .post('/api/orders')
        .set(authHeader(customer.token))
        .send({
          restaurantId: restRes.body.id,
          items: [{ mealId: mealRes.body.id, quantity: 1 }],
          tip: -5,
        });

      expect(res.status).toBe(400);
    });

    it('should snapshot meal price at order time', async () => {
      const owner = await registerUser('OWNER');
      const restRes = await api
        .post('/api/restaurants')
        .set(authHeader(owner.token))
        .send({ name: 'Price Snapshot Test' });

      const mealRes = await api
        .post(`/api/restaurants/${restRes.body.id}/meals`)
        .set(authHeader(owner.token))
        .send({ name: 'Snapshot Meal', price: 10.00 });

      const customer = await registerUser('CUSTOMER');

      // Place order at $10
      const orderRes = await api
        .post('/api/orders')
        .set(authHeader(customer.token))
        .send({
          restaurantId: restRes.body.id,
          items: [{ mealId: mealRes.body.id, quantity: 1 }],
        });

      expect(parseFloat(orderRes.body.totalAmount)).toBe(10.00);

      // Update meal price to $20
      await api
        .put(`/api/meals/${mealRes.body.id}`)
        .set(authHeader(owner.token))
        .send({ price: 20.00 });

      // Order should still show $10
      const detailRes = await api
        .get(`/api/orders/${orderRes.body.id}`)
        .set(authHeader(customer.token));

      expect(parseFloat(detailRes.body.totalAmount)).toBe(10.00);
      expect(parseFloat(detailRes.body.items[0].price)).toBe(10.00);
    });
  });
});
