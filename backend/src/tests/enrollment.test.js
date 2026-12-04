const { createUser, loginAs, authed, sampleCourse } = require('./helpers');

describe('Enrollment', () => {
  async function setup() {
    await createUser({ name: 'Admin', email: 'admin@example.com', password: 'Admin@123456', role: 'admin' });
    await createUser({ name: 'Asha', email: 'asha@example.com', password: 'Student@123456', role: 'student' });
    const admin = authed(await loginAs('admin@example.com', 'Admin@123456'));
    const student = authed(await loginAs('asha@example.com', 'Student@123456'));
    const course = await admin.post('/api/admin/courses').send(sampleCourse());
    return { admin, student, courseId: course.body.data.id, lessonId: course.body.data.lessons[0].id };
  }

  test('ENR-01 student can enroll and duplicate enrollment is rejected', async () => {
    const { student, courseId } = await setup();
    const first = await student.post('/api/enrollments').send({ courseId });
    expect(first.status).toBe(201);
    const second = await student.post('/api/enrollments').send({ courseId });
    expect(second.status).toBe(409);
    const mine = await student.get('/api/enrollments/me');
    expect(mine.body.data).toHaveLength(1);
  });

  test('ENR-02 inactive courses cannot be enrolled in', async () => {
    const { admin, student, courseId } = await setup();
    await admin.patch(`/api/admin/courses/${courseId}/status`).send({ status: 'inactive' });
    const response = await student.post('/api/enrollments').send({ courseId });
    expect(response.status).toBe(400);
  });

  test('ENR-03 unauthenticated enrollment is rejected', async () => {
    const request = require('supertest');
    const { app } = require('./helpers');
    const response = await request(app).post('/api/enrollments').send({ courseId: '64b000000000000000000001' });
    expect(response.status).toBe(401);
  });

  test('ENR-04 lesson progress is calculated for enrolled students only', async () => {
    const { student, courseId, lessonId } = await setup();
    const outsider = await createUser({ name: 'Other', email: 'other@example.com', password: 'Student@123456', role: 'student' });
    expect(outsider.email).toBe('other@example.com');
    const other = authed(await loginAs('other@example.com', 'Student@123456'));
    const blocked = await other.patch(`/api/enrollments/${courseId}/lessons/${lessonId}/complete`);
    expect(blocked.status).toBe(403);

    await student.post('/api/enrollments').send({ courseId });
    const completed = await student.patch(`/api/enrollments/${courseId}/lessons/${lessonId}/complete`);
    expect(completed.status).toBe(200);
    expect(completed.body.data.progress).toBe(50);
  });
});
