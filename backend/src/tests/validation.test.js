const { createUser, loginAs, authed, sampleCourse } = require('./helpers');
const request = require('supertest');
const { app } = require('./helpers');

describe('Validation', () => {
  test('VAL-01 missing required registration fields are rejected', async () => {
    const response = await request(app).post('/api/auth/register').send({ email: 'not-an-email' });
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test('VAL-02 invalid MongoDB ids are rejected', async () => {
    await createUser({ name: 'Admin', email: 'admin@example.com', password: 'Admin@123456', role: 'admin' });
    const admin = authed(await loginAs('admin@example.com', 'Admin@123456'));
    const response = await admin.get('/api/admin/courses/not-an-id');
    expect(response.status).toBe(400);
  });

  test('VAL-03 invalid duration and role escalation are rejected', async () => {
    await createUser({ name: 'Admin', email: 'admin@example.com', password: 'Admin@123456', role: 'admin' });
    const admin = authed(await loginAs('admin@example.com', 'Admin@123456'));
    const course = await admin.post('/api/admin/courses').send(sampleCourse());
    const response = await admin.post('/api/admin/tests').send({
      title: 'Bad duration',
      description: 'This test has an invalid duration value.',
      course: course.body.data.id,
      duration: 0,
      questions: [
        { questionText: 'Is zero a valid duration?', options: ['No', 'Yes'], correctAnswer: 0, points: 1 },
      ],
    });
    expect(response.status).toBe(400);

    const registration = await request(app).post('/api/auth/register').send({
      name: 'Would-be Admin',
      email: 'wouldbe@example.com',
      password: 'Student@123456',
      role: 'admin',
    });
    expect(registration.status).toBe(201);
    expect(registration.body.data.user.role).toBe('student');
  });

  test('VAL-04 cookie authenticated writes without CSRF are rejected', async () => {
    await createUser({ name: 'Asha', email: 'asha@example.com', password: 'Student@123456', role: 'student' });
    const session = await loginAs('asha@example.com', 'Student@123456');
    const response = await session.agent.post('/api/auth/logout');
    expect(response.status).toBe(403);
  });
});
