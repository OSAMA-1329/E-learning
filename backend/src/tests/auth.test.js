const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { app, createUser, loginAs } = require('./helpers');
const request = require('supertest');

describe('Authentication', () => {
  test('AUTH-01 student registration creates a student and does not return the password', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'New Student',
      email: 'new.student@example.com',
      password: 'Student@123456',
      role: 'admin',
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.role).toBe('student');
    expect(response.body.data.user.password).toBeUndefined();
    expect(response.body.data.csrfToken).toEqual(expect.any(String));
    expect(response.headers['set-cookie'].join(';')).toMatch(/accessToken=/);

    const stored = await User.findOne({ email: 'new.student@example.com' }).select('+password');
    expect(stored.role).toBe('student');
    expect(stored.password).not.toBe('Student@123456');
    expect(await bcrypt.compare('Student@123456', stored.password)).toBe(true);
  });

  test('AUTH-02 duplicate email registration is rejected', async () => {
    await createUser({ name: 'Asha', email: 'asha@example.com', password: 'Student@123456', role: 'student' });
    const response = await request(app).post('/api/auth/register').send({
      name: 'Asha Again',
      email: 'asha@example.com',
      password: 'Student@123456',
    });
    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
  });

  test('AUTH-03 login succeeds with correct credentials', async () => {
    await createUser({ name: 'Admin', email: 'admin@example.com', password: 'Admin@123456', role: 'admin' });
    const response = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'Admin@123456',
    });
    expect(response.status).toBe(200);
    expect(response.body.data.user.role).toBe('admin');
    expect(response.body.data.user.password).toBeUndefined();
  });

  test('AUTH-04 login fails with incorrect credentials', async () => {
    await createUser({ name: 'Admin', email: 'admin@example.com', password: 'Admin@123456', role: 'admin' });
    const response = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'wrong-password',
    });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Invalid email or password');
  });

  test('AUTH-05 missing authentication is rejected', async () => {
    const response = await request(app).get('/api/auth/me');
    expect(response.status).toBe(401);
  });

  test('AUTH-06 invalid JWT is rejected', async () => {
    const response = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-valid-token');
    expect(response.status).toBe(401);
  });

  test('AUTH-07 current user profile returns the authenticated user', async () => {
    await createUser({ name: 'Asha', email: 'asha@example.com', password: 'Student@123456', role: 'student' });
    const session = await loginAs('asha@example.com', 'Student@123456');
    const response = await session.agent.get('/api/auth/me');
    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe('asha@example.com');
    expect(response.body.data.user.password).toBeUndefined();
  });

  test('AUTH-08 logout clears the session cookie', async () => {
    await createUser({ name: 'Asha', email: 'asha@example.com', password: 'Student@123456', role: 'student' });
    const session = await loginAs('asha@example.com', 'Student@123456');
    const response = await session.agent.post('/api/auth/logout').set('X-CSRF-Token', session.csrf);
    expect(response.status).toBe(200);
    const me = await session.agent.get('/api/auth/me');
    expect(me.status).toBe(401);
  });
});
