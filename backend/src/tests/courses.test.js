const { app, createUser, loginAs, authed, sampleCourse } = require('./helpers');

describe('Authorization and courses', () => {
  async function users() {
    await createUser({ name: 'Admin', email: 'admin@example.com', password: 'Admin@123456', role: 'admin' });
    await createUser({ name: 'Asha', email: 'asha@example.com', password: 'Student@123456', role: 'student' });
    const admin = authed(await loginAs('admin@example.com', 'Admin@123456'));
    const student = authed(await loginAs('asha@example.com', 'Student@123456'));
    return { admin, student };
  }

  test('AUTHZ-01 student cannot access an admin endpoint', async () => {
    const { student } = await users();
    const response = await student.get('/api/admin/courses');
    expect(response.status).toBe(403);
  });

  test('AUTHZ-02 admin can access an admin endpoint', async () => {
    const { admin } = await users();
    const response = await admin.get('/api/admin/dashboard');
    expect(response.status).toBe(200);
    expect(response.body.data.stats).toEqual(expect.objectContaining({ students: expect.any(Number) }));
  });

  test('AUTHZ-03 unauthenticated course creation is rejected', async () => {
    const request = require('supertest');
    const response = await request(app).post('/api/admin/courses').send(sampleCourse());
    expect(response.status).toBe(401);
  });

  test('COURSE-01 admin creates, updates, and deletes a course', async () => {
    const { admin } = await users();
    const created = await admin.post('/api/admin/courses').send(sampleCourse());
    expect(created.status).toBe(201);
    expect(created.body.data.title).toBe('Layout Systems');
    const id = created.body.data.id;

    const updated = await admin.put(`/api/admin/courses/${id}`).send(sampleCourse({ title: 'Layout Systems II', description: 'Updated description for the layout course.' }));
    expect(updated.status).toBe(200);
    expect(updated.body.data.title).toBe('Layout Systems II');

    const status = await admin.patch(`/api/admin/courses/${id}/status`).send({ status: 'inactive' });
    expect(status.status).toBe(200);
    expect(status.body.data.status).toBe('inactive');

    const removed = await admin.delete(`/api/admin/courses/${id}`);
    expect(removed.status).toBe(200);
  });

  test('COURSE-02 student views only active courses and cannot create one', async () => {
    const { admin, student } = await users();
    await admin.post('/api/admin/courses').send(sampleCourse({ title: 'Visible Course' }));
    const hidden = await admin.post('/api/admin/courses').send(sampleCourse({ title: 'Hidden Course', status: 'inactive' }));
    expect(hidden.status).toBe(201);

    const list = await student.get('/api/courses');
    expect(list.status).toBe(200);
    expect(list.body.data.items.map((course) => course.title)).toContain('Visible Course');
    expect(list.body.data.items.map((course) => course.title)).not.toContain('Hidden Course');

    const forbidden = await student.post('/api/admin/courses').send(sampleCourse());
    expect(forbidden.status).toBe(403);
  });

  test('COURSE-03 deleting a course with an enrollment is rejected', async () => {
    const { admin, student } = await users();
    const created = await admin.post('/api/admin/courses').send(sampleCourse());
    const enrolled = await student.post('/api/enrollments').send({ courseId: created.body.data.id });
    expect(enrolled.status).toBe(201);
    const removed = await admin.delete(`/api/admin/courses/${created.body.data.id}`);
    expect(removed.status).toBe(409);
  });
});
