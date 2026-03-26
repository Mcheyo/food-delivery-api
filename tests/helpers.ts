import request from 'supertest';
import app from '../src/app';

export const api = request(app);

export async function loginAsAdmin(): Promise<string> {
  const res = await api
    .post('/api/auth/login')
    .send({ email: 'admin@fooddelivery.com', password: 'Admin123!' });
  return res.body.token;
}

export async function registerUser(
  role: 'CUSTOMER' | 'OWNER',
  email?: string,
): Promise<{ token: string; user: any }> {
  const uniqueEmail = email || `${role.toLowerCase()}-${Date.now()}@test.com`;
  const res = await api
    .post('/api/auth/register')
    .send({
      email: uniqueEmail,
      password: 'Test1234!',
      name: `Test ${role}`,
      role,
    });
  return { token: res.body.token, user: res.body.user };
}

export function authHeader(token: string) {
  return { Authorization: `Bearer ${token}` };
}
