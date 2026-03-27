import { api, loginAsAdmin, registerUser, authHeader } from './helpers';

describe('Restaurants', () => {
  let adminToken: string;
  let ownerToken: string;
  let ownerId: string;
  let customerToken: string;

  beforeAll(async () => {
    adminToken = await loginAsAdmin();
    const owner = await registerUser('OWNER');
    ownerToken = owner.token;
    ownerId = owner.user.id;
    const customer = await registerUser('CUSTOMER');
    customerToken = customer.token;
  });

  let restaurantId: string;

  describe('POST /api/restaurants', () => {
    it('should allow owner to create a restaurant', async () => {
      const res = await api
        .post('/api/restaurants')
        .set(authHeader(ownerToken))
        .send({ name: 'Pizza Place', description: 'Best pizza in town' });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Pizza Place');
      expect(res.body.owner.id).toBe(ownerId);
      restaurantId = res.body.id;
    });

    it('should allow admin to create a restaurant', async () => {
      const res = await api
        .post('/api/restaurants')
        .set(authHeader(adminToken))
        .send({ name: 'Admin Restaurant', description: 'Admin-created' });

      expect(res.status).toBe(201);
    });

    it('should reject customer creating a restaurant', async () => {
      const res = await api
        .post('/api/restaurants')
        .set(authHeader(customerToken))
        .send({ name: 'No Way', description: 'Should fail' });

      expect(res.status).toBe(403);
    });

    it('should reject unauthenticated request', async () => {
      const res = await api
        .post('/api/restaurants')
        .send({ name: 'No Auth' });

      expect(res.status).toBe(401);
    });

    it('should reject empty name', async () => {
      const res = await api
        .post('/api/restaurants')
        .set(authHeader(ownerToken))
        .send({ name: '', description: 'No name' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/restaurants', () => {
    it('should list restaurants without authentication', async () => {
      const res = await api.get('/api/restaurants');

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.meta).toBeDefined();
    });

    it('should support pagination', async () => {
      const res = await api.get('/api/restaurants?page=1&limit=1');

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(1);
      expect(res.body.meta.limit).toBe(1);
    });
  });

  describe('GET /api/restaurants/:id', () => {
    it('should get restaurant with meals', async () => {
      const res = await api.get(`/api/restaurants/${restaurantId}`);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Pizza Place');
      expect(res.body.meals).toBeDefined();
      expect(res.body.owner).toBeDefined();
    });

    it('should return 404 for non-existent restaurant', async () => {
      const res = await api.get('/api/restaurants/00000000-0000-0000-0000-000000000000');

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/restaurants/:id', () => {
    it('should allow owner to update own restaurant', async () => {
      const res = await api
        .put(`/api/restaurants/${restaurantId}`)
        .set(authHeader(ownerToken))
        .send({ name: 'Updated Pizza Place' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Updated Pizza Place');
    });

    it('should allow admin to update any restaurant', async () => {
      const res = await api
        .put(`/api/restaurants/${restaurantId}`)
        .set(authHeader(adminToken))
        .send({ description: 'Admin updated' });

      expect(res.status).toBe(200);
      expect(res.body.description).toBe('Admin updated');
    });

    it('should reject other owner updating restaurant', async () => {
      const otherOwner = await registerUser('OWNER');

      const res = await api
        .put(`/api/restaurants/${restaurantId}`)
        .set(authHeader(otherOwner.token))
        .send({ name: 'Stolen' });

      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/restaurants/:id', () => {
    it('should reject other owner deleting restaurant', async () => {
      const otherOwner = await registerUser('OWNER');

      const res = await api
        .delete(`/api/restaurants/${restaurantId}`)
        .set(authHeader(otherOwner.token));

      expect(res.status).toBe(403);
    });

    it('should allow owner to delete own restaurant', async () => {
      // Create a restaurant to delete
      const createRes = await api
        .post('/api/restaurants')
        .set(authHeader(ownerToken))
        .send({ name: 'To Delete' });

      const res = await api
        .delete(`/api/restaurants/${createRes.body.id}`)
        .set(authHeader(ownerToken));

      expect(res.status).toBe(204);

      // Verify deleted
      const check = await api.get(`/api/restaurants/${createRes.body.id}`);
      expect(check.status).toBe(404);
    });

    it('should allow admin to delete any restaurant', async () => {
      const createRes = await api
        .post('/api/restaurants')
        .set(authHeader(ownerToken))
        .send({ name: 'Admin Will Delete' });

      const res = await api
        .delete(`/api/restaurants/${createRes.body.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(204);
    });
  });
});
