import { api, loginAsAdmin, registerUser, authHeader } from './helpers';
import prisma from '../src/lib/prisma';

describe('Order Enhancements', () => {
  let adminToken: string;
  let ownerToken: string;
  let customerToken: string;
  let restaurantId: string;
  let mealId: string;

  beforeAll(async () => {
    adminToken = await loginAsAdmin();

    const owner = await registerUser('OWNER');
    ownerToken = owner.token;

    const customer = await registerUser('CUSTOMER');
    customerToken = customer.token;

    // Create restaurant and meal
    const restRes = await api
      .post('/api/restaurants')
      .set(authHeader(ownerToken))
      .send({ name: 'Enhanced Order Restaurant' });
    restaurantId = restRes.body.id;

    const mealRes = await api
      .post(`/api/restaurants/${restaurantId}/meals`)
      .set(authHeader(ownerToken))
      .send({ name: 'Steak', price: 25.00 });
    mealId = mealRes.body.id;

    // Create active coupon
    await api
      .post('/api/coupons')
      .set(authHeader(adminToken))
      .send({ code: 'ORDER10', discount: 10 });
  });

  describe('Orders with coupons', () => {
    it('should apply coupon discount to order', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId, quantity: 2 }],
          couponCode: 'ORDER10',
        });

      expect(res.status).toBe(201);
      // 2 * 25 = 50, 10% off = 45
      expect(parseFloat(res.body.totalAmount)).toBe(45.00);
      expect(res.body.couponCode).toBe('ORDER10');
      expect(parseFloat(res.body.discount)).toBe(10);
    });

    it('should apply coupon and tip together', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId, quantity: 2 }],
          couponCode: 'ORDER10',
          tip: 5.00,
        });

      expect(res.status).toBe(201);
      // 2 * 25 = 50, 10% off = 45, + 5 tip = 50
      expect(parseFloat(res.body.totalAmount)).toBe(50.00);
      expect(parseFloat(res.body.tip)).toBe(5.00);
    });

    it('should reject invalid coupon code', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId, quantity: 1 }],
          couponCode: 'DOESNOTEXIST',
        });

      expect(res.status).toBe(400);
    });

    it('should reject inactive coupon', async () => {
      // Create and deactivate a coupon
      const createRes = await api
        .post('/api/coupons')
        .set(authHeader(adminToken))
        .send({ code: 'INACTIVE20', discount: 20 });

      await api
        .patch(`/api/coupons/${createRes.body.id}`)
        .set(authHeader(adminToken))
        .send({ active: false });

      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId, quantity: 1 }],
          couponCode: 'INACTIVE20',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/orders/:id/history', () => {
    let orderId: string;

    beforeAll(async () => {
      // Create an order and move through some statuses
      const createRes = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId, quantity: 1 }],
        });
      orderId = createRes.body.id;

      await api
        .patch(`/api/orders/${orderId}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'PROCESSING' });

      await api
        .patch(`/api/orders/${orderId}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'IN_ROUTE' });
    });

    it('should return full status history with timestamps', async () => {
      const res = await api
        .get(`/api/orders/${orderId}/history`)
        .set(authHeader(customerToken));

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(3);
      expect(res.body[0].status).toBe('PLACED');
      expect(res.body[1].status).toBe('PROCESSING');
      expect(res.body[2].status).toBe('IN_ROUTE');
      res.body.forEach((entry: any) => {
        expect(entry.timestamp).toBeDefined();
      });
    });

    it('should allow owner to view order history', async () => {
      const res = await api
        .get(`/api/orders/${orderId}/history`)
        .set(authHeader(ownerToken));

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(3);
    });

    it('should allow admin to view any order history', async () => {
      const res = await api
        .get(`/api/orders/${orderId}/history`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
    });

    it('should deny other customer access to history', async () => {
      const otherCustomer = await registerUser('CUSTOMER');

      const res = await api
        .get(`/api/orders/${orderId}/history`)
        .set(authHeader(otherCustomer.token));

      expect(res.status).toBe(403);
    });

    it('should return 404 for non-existent order', async () => {
      const res = await api
        .get('/api/orders/00000000-0000-0000-0000-000000000000/history')
        .set(authHeader(customerToken));

      expect(res.status).toBe(404);
    });
  });

  describe('Order date range filters', () => {
    it('should filter orders by from date', async () => {
      const res = await api
        .get('/api/orders?from=2020-01-01')
        .set(authHeader(customerToken));

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('should filter orders by to date', async () => {
      const res = await api
        .get('/api/orders?to=2020-01-01')
        .set(authHeader(customerToken));

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(0);
    });

    it('should filter orders by date range', async () => {
      const today = new Date().toISOString().split('T')[0];
      const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

      const res = await api
        .get(`/api/orders?from=${today}&to=${tomorrow}`)
        .set(authHeader(customerToken));

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });
  });
});
