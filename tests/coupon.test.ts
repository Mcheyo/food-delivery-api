import { api, loginAsAdmin, registerUser, authHeader } from './helpers';

describe('Coupons', () => {
  let adminToken: string;
  let customerToken: string;
  let ownerToken: string;

  beforeAll(async () => {
    adminToken = await loginAsAdmin();
    const customer = await registerUser('CUSTOMER');
    customerToken = customer.token;
    const owner = await registerUser('OWNER');
    ownerToken = owner.token;
  });

  let couponId: string;

  describe('POST /api/coupons', () => {
    it('should allow admin to create a coupon', async () => {
      const res = await api
        .post('/api/coupons')
        .set(authHeader(adminToken))
        .send({ code: 'SAVE10', discount: 10 });

      expect(res.status).toBe(201);
      expect(res.body.code).toBe('SAVE10');
      expect(parseFloat(res.body.discount)).toBe(10);
      expect(res.body.active).toBe(true);
      couponId = res.body.id;
    });

    it('should create another coupon for later tests', async () => {
      const res = await api
        .post('/api/coupons')
        .set(authHeader(adminToken))
        .send({ code: 'HALF50', discount: 50 });

      expect(res.status).toBe(201);
    });

    it('should reject duplicate coupon code', async () => {
      const res = await api
        .post('/api/coupons')
        .set(authHeader(adminToken))
        .send({ code: 'SAVE10', discount: 15 });

      expect(res.status).toBe(409);
    });

    it('should reject discount over 100%', async () => {
      const res = await api
        .post('/api/coupons')
        .set(authHeader(adminToken))
        .send({ code: 'TOOMUCH', discount: 150 });

      expect(res.status).toBe(400);
    });

    it('should reject zero discount', async () => {
      const res = await api
        .post('/api/coupons')
        .set(authHeader(adminToken))
        .send({ code: 'ZERO', discount: 0 });

      expect(res.status).toBe(400);
    });

    it('should reject customer access', async () => {
      const res = await api
        .post('/api/coupons')
        .set(authHeader(customerToken))
        .send({ code: 'NOPE', discount: 10 });

      expect(res.status).toBe(403);
    });

    it('should reject owner access', async () => {
      const res = await api
        .post('/api/coupons')
        .set(authHeader(ownerToken))
        .send({ code: 'NOPE', discount: 10 });

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/coupons', () => {
    it('should list coupons for admin', async () => {
      const res = await api
        .get('/api/coupons')
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      expect(res.body.meta).toBeDefined();
    });

    it('should reject non-admin access', async () => {
      const res = await api
        .get('/api/coupons')
        .set(authHeader(customerToken));

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/coupons/:id', () => {
    it('should get coupon by id', async () => {
      const res = await api
        .get(`/api/coupons/${couponId}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('SAVE10');
    });

    it('should return 404 for non-existent coupon', async () => {
      const res = await api
        .get('/api/coupons/00000000-0000-0000-0000-000000000000')
        .set(authHeader(adminToken));

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/coupons/:id', () => {
    it('should deactivate a coupon', async () => {
      const res = await api
        .patch(`/api/coupons/${couponId}`)
        .set(authHeader(adminToken))
        .send({ active: false });

      expect(res.status).toBe(200);
      expect(res.body.active).toBe(false);
    });

    it('should reactivate a coupon', async () => {
      const res = await api
        .patch(`/api/coupons/${couponId}`)
        .set(authHeader(adminToken))
        .send({ active: true });

      expect(res.status).toBe(200);
      expect(res.body.active).toBe(true);
    });

    it('should update coupon discount', async () => {
      const res = await api
        .patch(`/api/coupons/${couponId}`)
        .set(authHeader(adminToken))
        .send({ discount: 15 });

      expect(res.status).toBe(200);
      expect(parseFloat(res.body.discount)).toBe(15);
    });
  });

  describe('GET /api/coupons/validate/:code', () => {
    it('should allow customer to validate an active coupon', async () => {
      const res = await api
        .get('/api/coupons/validate/SAVE10')
        .set(authHeader(customerToken));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('SAVE10');
      expect(parseFloat(res.body.discount)).toBe(15);
    });

    it('should allow owner to validate an active coupon', async () => {
      const res = await api
        .get('/api/coupons/validate/SAVE10')
        .set(authHeader(ownerToken));

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('SAVE10');
    });

    it('should return 400 for non-existent coupon code', async () => {
      const res = await api
        .get('/api/coupons/validate/DOESNOTEXIST')
        .set(authHeader(customerToken));

      expect(res.status).toBe(400);
    });

    it('should return 400 for inactive coupon', async () => {
      // Deactivate the coupon first
      await api
        .patch(`/api/coupons/${couponId}`)
        .set(authHeader(adminToken))
        .send({ active: false });

      const res = await api
        .get('/api/coupons/validate/SAVE10')
        .set(authHeader(customerToken));

      expect(res.status).toBe(400);

      // Reactivate for subsequent tests
      await api
        .patch(`/api/coupons/${couponId}`)
        .set(authHeader(adminToken))
        .send({ active: true });
    });

    it('should reject unauthenticated access', async () => {
      const res = await api
        .get('/api/coupons/validate/SAVE10');

      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /api/coupons/:id', () => {
    it('should delete a coupon', async () => {
      const createRes = await api
        .post('/api/coupons')
        .set(authHeader(adminToken))
        .send({ code: 'TODELETE', discount: 5 });

      const res = await api
        .delete(`/api/coupons/${createRes.body.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(204);

      const check = await api
        .get(`/api/coupons/${createRes.body.id}`)
        .set(authHeader(adminToken));
      expect(check.status).toBe(404);
    });
  });
});
