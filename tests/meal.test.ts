import { api, loginAsAdmin, registerUser, authHeader } from './helpers';

describe('Meals', () => {
  let adminToken: string;
  let ownerToken: string;
  let customerToken: string;
  let restaurantId: string;

  beforeAll(async () => {
    adminToken = await loginAsAdmin();
    const owner = await registerUser('OWNER');
    ownerToken = owner.token;
    const customer = await registerUser('CUSTOMER');
    customerToken = customer.token;

    // Create a restaurant for the owner
    const res = await api
      .post('/api/restaurants')
      .set(authHeader(ownerToken))
      .send({ name: 'Meal Test Restaurant', description: 'For meal tests' });
    restaurantId = res.body.id;
  });

  let mealId: string;

  describe('POST /api/restaurants/:restaurantId/meals', () => {
    it('should allow owner to add meal to own restaurant', async () => {
      const res = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(ownerToken))
        .send({ name: 'Margherita', description: 'Classic pizza', price: 12.99 });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Margherita');
      expect(parseFloat(res.body.price)).toBe(12.99);
      mealId = res.body.id;
    });

    it('should allow admin to add meal to any restaurant', async () => {
      const res = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(adminToken))
        .send({ name: 'Admin Meal', price: 9.99 });

      expect(res.status).toBe(201);
    });

    it('should reject customer adding a meal', async () => {
      const res = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(customerToken))
        .send({ name: 'No Way', price: 5.0 });

      expect(res.status).toBe(403);
    });

    it('should reject other owner adding meal', async () => {
      const otherOwner = await registerUser('OWNER');
      const res = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(otherOwner.token))
        .send({ name: 'Nope', price: 5.0 });

      expect(res.status).toBe(403);
    });

    it('should reject negative price', async () => {
      const res = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(ownerToken))
        .send({ name: 'Bad Price', price: -5.0 });

      expect(res.status).toBe(400);
    });

    it('should reject zero price', async () => {
      const res = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(ownerToken))
        .send({ name: 'Free', price: 0 });

      expect(res.status).toBe(400);
    });

    it('should return 404 for non-existent restaurant', async () => {
      const res = await api
        .post('/api/restaurants/00000000-0000-0000-0000-000000000000/meals')
        .set(authHeader(ownerToken))
        .send({ name: 'Orphan', price: 5.0 });

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/restaurants/:restaurantId/meals', () => {
    it('should list meals for a restaurant', async () => {
      const res = await api.get(`/api/restaurants/${restaurantId}/meals`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.meta).toBeDefined();
    });

    it('should return 404 for non-existent restaurant', async () => {
      const res = await api.get('/api/restaurants/00000000-0000-0000-0000-000000000000/meals');

      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/meals/:id', () => {
    it('should get meal by id with restaurant info', async () => {
      const res = await api.get(`/api/meals/${mealId}`);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Margherita');
      expect(res.body.restaurant).toBeDefined();
    });

    it('should return 404 for non-existent meal', async () => {
      const res = await api.get('/api/meals/00000000-0000-0000-0000-000000000000');

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/meals/:id', () => {
    it('should allow owner to update meal', async () => {
      const res = await api
        .put(`/api/meals/${mealId}`)
        .set(authHeader(ownerToken))
        .send({ price: 14.99 });

      expect(res.status).toBe(200);
      expect(parseFloat(res.body.price)).toBe(14.99);
    });

    it('should allow admin to update any meal', async () => {
      const res = await api
        .put(`/api/meals/${mealId}`)
        .set(authHeader(adminToken))
        .send({ name: 'Admin Updated Margherita' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Admin Updated Margherita');
    });

    it('should reject other owner updating meal', async () => {
      const otherOwner = await registerUser('OWNER');
      const res = await api
        .put(`/api/meals/${mealId}`)
        .set(authHeader(otherOwner.token))
        .send({ name: 'Stolen' });

      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/meals/:id', () => {
    it('should reject other owner deleting meal', async () => {
      const otherOwner = await registerUser('OWNER');
      const res = await api
        .delete(`/api/meals/${mealId}`)
        .set(authHeader(otherOwner.token));

      expect(res.status).toBe(403);
    });

    it('should allow owner to delete meal', async () => {
      // Create a meal to delete
      const createRes = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(ownerToken))
        .send({ name: 'To Delete', price: 5.0 });

      const res = await api
        .delete(`/api/meals/${createRes.body.id}`)
        .set(authHeader(ownerToken));

      expect(res.status).toBe(204);
    });

    it('should allow admin to delete any meal', async () => {
      const createRes = await api
        .post(`/api/restaurants/${restaurantId}/meals`)
        .set(authHeader(ownerToken))
        .send({ name: 'Admin Delete', price: 5.0 });

      const res = await api
        .delete(`/api/meals/${createRes.body.id}`)
        .set(authHeader(adminToken));

      expect(res.status).toBe(204);
    });
  });
});
