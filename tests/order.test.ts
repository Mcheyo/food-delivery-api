import { api, loginAsAdmin, registerUser, authHeader } from './helpers';

describe('Orders', () => {
  let adminToken: string;
  let ownerToken: string;
  let ownerId: string;
  let customerToken: string;
  let customerId: string;
  let restaurantId: string;
  let meal1Id: string;
  let meal2Id: string;

  beforeAll(async () => {
    adminToken = await loginAsAdmin();

    const owner = await registerUser('OWNER');
    ownerToken = owner.token;
    ownerId = owner.user.id;

    const customer = await registerUser('CUSTOMER');
    customerToken = customer.token;
    customerId = customer.user.id;

    // Create restaurant and meals
    const restRes = await api
      .post('/api/restaurants')
      .set(authHeader(ownerToken))
      .send({ name: 'Order Test Restaurant' });
    restaurantId = restRes.body.id;

    const meal1Res = await api
      .post(`/api/restaurants/${restaurantId}/meals`)
      .set(authHeader(ownerToken))
      .send({ name: 'Burger', price: 10.00 });
    meal1Id = meal1Res.body.id;

    const meal2Res = await api
      .post(`/api/restaurants/${restaurantId}/meals`)
      .set(authHeader(ownerToken))
      .send({ name: 'Fries', price: 5.00 });
    meal2Id = meal2Res.body.id;
  });

  let orderId: string;

  describe('POST /api/orders', () => {
    it('should allow customer to place an order', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [
            { mealId: meal1Id, quantity: 2 },
            { mealId: meal2Id, quantity: 1 },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('PLACED');
      expect(parseFloat(res.body.totalAmount)).toBe(25.00); // 2*10 + 1*5
      expect(res.body.items.length).toBe(2);
      expect(res.body.statusHistory.length).toBe(1);
      expect(res.body.statusHistory[0].status).toBe('PLACED');
      orderId = res.body.id;
    });

    it('should allow order with tip', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
          tip: 3.50,
        });

      expect(res.status).toBe(201);
      expect(parseFloat(res.body.totalAmount)).toBe(13.50); // 10 + 3.50
      expect(parseFloat(res.body.tip)).toBe(3.50);
    });

    it('should reject empty items', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [],
        });

      expect(res.status).toBe(400);
    });

    it('should reject non-existent meal', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: '00000000-0000-0000-0000-000000000000', quantity: 1 }],
        });

      expect(res.status).toBe(400);
    });

    it('should reject meals from different restaurants', async () => {
      // Create another restaurant with a meal
      const otherOwner = await registerUser('OWNER');
      const otherRest = await api
        .post('/api/restaurants')
        .set(authHeader(otherOwner.token))
        .send({ name: 'Other Place' });

      const otherMeal = await api
        .post(`/api/restaurants/${otherRest.body.id}/meals`)
        .set(authHeader(otherOwner.token))
        .send({ name: 'Taco', price: 8.00 });

      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [
            { mealId: meal1Id, quantity: 1 },
            { mealId: otherMeal.body.id, quantity: 1 },
          ],
        });

      expect(res.status).toBe(400);
    });

    it('should reject owner placing an order', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(ownerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
        });

      expect(res.status).toBe(403);
    });

    it('should reject non-existent restaurant', async () => {
      const res = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId: '00000000-0000-0000-0000-000000000000',
          items: [{ mealId: meal1Id, quantity: 1 }],
        });

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/orders', () => {
    it('should list customer own orders', async () => {
      const res = await api
        .get('/api/orders')
        .set(authHeader(customerToken));

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      res.body.data.forEach((order: any) => {
        expect(order.customer.id).toBe(customerId);
      });
    });

    it('should list owner restaurant orders', async () => {
      const res = await api
        .get('/api/orders')
        .set(authHeader(ownerToken));

      expect(res.status).toBe(200);
      res.body.data.forEach((order: any) => {
        expect(order.restaurant.id).toBe(restaurantId);
      });
    });

    it('should list all orders for admin', async () => {
      const res = await api
        .get('/api/orders')
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('should filter by status', async () => {
      const res = await api
        .get('/api/orders?status=PLACED')
        .set(authHeader(customerToken));

      expect(res.status).toBe(200);
      res.body.data.forEach((order: any) => {
        expect(order.status).toBe('PLACED');
      });
    });
  });

  describe('GET /api/orders/:id', () => {
    it('should get order detail with history', async () => {
      const res = await api
        .get(`/api/orders/${orderId}`)
        .set(authHeader(customerToken));

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(orderId);
      expect(res.body.items).toBeDefined();
      expect(res.body.statusHistory).toBeDefined();
      expect(res.body.restaurant).toBeDefined();
    });

    it('should allow owner to view order for their restaurant', async () => {
      const res = await api
        .get(`/api/orders/${orderId}`)
        .set(authHeader(ownerToken));

      expect(res.status).toBe(200);
    });

    it('should deny other customer access', async () => {
      const otherCustomer = await registerUser('CUSTOMER');

      const res = await api
        .get(`/api/orders/${orderId}`)
        .set(authHeader(otherCustomer.token));

      expect(res.status).toBe(403);
    });

    it('should allow admin to view any order', async () => {
      const res = await api
        .get(`/api/orders/${orderId}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
    });
  });

  describe('PATCH /api/orders/:id/status', () => {
    it('should allow customer to cancel a PLACED order', async () => {
      // Create a fresh order to cancel
      const createRes = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
        });

      const res = await api
        .patch(`/api/orders/${createRes.body.id}/status`)
        .set(authHeader(customerToken))
        .send({ status: 'CANCELED' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('CANCELED');
    });

    it('should allow owner to cancel a PLACED order', async () => {
      const createRes = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
        });

      const res = await api
        .patch(`/api/orders/${createRes.body.id}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'CANCELED' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('CANCELED');
    });

    it('should walk through the full happy path: PLACED -> PROCESSING -> IN_ROUTE -> DELIVERED -> RECEIVED', async () => {
      // Create order
      const createRes = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
        });
      const id = createRes.body.id;

      // PLACED -> PROCESSING (owner)
      let res = await api
        .patch(`/api/orders/${id}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'PROCESSING' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('PROCESSING');

      // PROCESSING -> IN_ROUTE (owner)
      res = await api
        .patch(`/api/orders/${id}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'IN_ROUTE' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('IN_ROUTE');

      // IN_ROUTE -> DELIVERED (owner)
      res = await api
        .patch(`/api/orders/${id}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'DELIVERED' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('DELIVERED');

      // DELIVERED -> RECEIVED (customer)
      res = await api
        .patch(`/api/orders/${id}/status`)
        .set(authHeader(customerToken))
        .send({ status: 'RECEIVED' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('RECEIVED');

      // Verify full status history
      const detailRes = await api
        .get(`/api/orders/${id}`)
        .set(authHeader(customerToken));
      expect(detailRes.body.statusHistory.length).toBe(5);
      expect(detailRes.body.statusHistory.map((h: any) => h.status)).toEqual([
        'PLACED', 'PROCESSING', 'IN_ROUTE', 'DELIVERED', 'RECEIVED',
      ]);
    });

    it('should reject invalid transition (PROCESSING -> PLACED)', async () => {
      const createRes = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
        });

      // Move to PROCESSING
      await api
        .patch(`/api/orders/${createRes.body.id}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'PROCESSING' });

      // Try invalid transition
      const res = await api
        .patch(`/api/orders/${createRes.body.id}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'PLACED' });

      expect(res.status).toBe(400);
    });

    it('should reject cancel from PROCESSING', async () => {
      const createRes = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
        });

      await api
        .patch(`/api/orders/${createRes.body.id}/status`)
        .set(authHeader(ownerToken))
        .send({ status: 'PROCESSING' });

      const res = await api
        .patch(`/api/orders/${createRes.body.id}/status`)
        .set(authHeader(customerToken))
        .send({ status: 'CANCELED' });

      expect(res.status).toBe(400);
    });

    it('should reject customer advancing to PROCESSING', async () => {
      const createRes = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
        });

      const res = await api
        .patch(`/api/orders/${createRes.body.id}/status`)
        .set(authHeader(customerToken))
        .send({ status: 'PROCESSING' });

      expect(res.status).toBe(403);
    });

    it('should deny other customer from changing order status', async () => {
      const otherCustomer = await registerUser('CUSTOMER');

      const res = await api
        .patch(`/api/orders/${orderId}/status`)
        .set(authHeader(otherCustomer.token))
        .send({ status: 'CANCELED' });

      expect(res.status).toBe(403);
    });

    it('should deny other owner from changing order status', async () => {
      const otherOwner = await registerUser('OWNER');

      const createRes = await api
        .post('/api/orders')
        .set(authHeader(customerToken))
        .send({
          restaurantId,
          items: [{ mealId: meal1Id, quantity: 1 }],
        });

      const res = await api
        .patch(`/api/orders/${createRes.body.id}/status`)
        .set(authHeader(otherOwner.token))
        .send({ status: 'PROCESSING' });

      expect(res.status).toBe(403);
    });
  });
});
