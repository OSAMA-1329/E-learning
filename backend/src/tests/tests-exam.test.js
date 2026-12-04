const TestAttempt = require('../models/TestAttempt');
const { createUser, loginAs, authed, sampleCourse, sampleTest } = require('./helpers');

async function setup() {
  await createUser({ name: 'Admin', email: 'admin@example.com', password: 'Admin@123456', role: 'admin' });
  await createUser({ name: 'Asha', email: 'asha@example.com', password: 'Student@123456', role: 'student' });
  await createUser({ name: 'Other', email: 'other@example.com', password: 'Student@123456', role: 'student' });
  const admin = authed(await loginAs('admin@example.com', 'Admin@123456'));
  const student = authed(await loginAs('asha@example.com', 'Student@123456'));
  const other = authed(await loginAs('other@example.com', 'Student@123456'));
  const course = await admin.post('/api/admin/courses').send(sampleCourse());
  const courseId = course.body.data.id;
  const created = await admin.post('/api/admin/tests').send(sampleTest(courseId));
  return { admin, student, other, courseId, testId: created.body.data.id, test: created.body.data };
}

describe('Online tests', () => {
  test('TEST-01 admin can create a test with questions', async () => {
    const { test } = await setup();
    expect(test.questions).toHaveLength(2);
    expect(test.questions[0].correctAnswer).toBe(1);
  });

  test('TEST-02 enrolled student does not receive correct answers before submission', async () => {
    const { student, courseId, testId } = await setup();
    await student.post('/api/enrollments').send({ courseId });
    const detail = await student.get(`/api/tests/${testId}`);
    expect(detail.status).toBe(200);
    expect(JSON.stringify(detail.body)).not.toContain('correctAnswer');

    const started = await student.post(`/api/tests/${testId}/start`);
    expect(started.status).toBe(200);
    expect(started.body.data.test.questions[0].options).toHaveLength(3);
    expect(started.body.data.test.questions[0].correctAnswer).toBeUndefined();
    expect(JSON.stringify(started.body)).not.toContain('correctAnswer');
  });

  test('TEST-03 a student who is not enrolled cannot start the test', async () => {
    const { other, testId } = await setup();
    const response = await other.post(`/api/tests/${testId}/start`);
    expect(response.status).toBe(403);
  });

  test('TEST-04 backend scores a submission and blocks a second submission', async () => {
    const { student, courseId, testId } = await setup();
    await student.post('/api/enrollments').send({ courseId });
    await student.post(`/api/tests/${testId}/start`);
    const submitted = await student.post(`/api/tests/${testId}/submit`).send({
      answers: [
        { questionIndex: 0, selectedOption: 1 },
        { questionIndex: 1, selectedOption: 0 },
      ],
      score: 0,
      percentage: 0,
    });
    expect(submitted.status).toBe(200);
    expect(submitted.body.data.score).toBe(10);
    expect(submitted.body.data.totalMarks).toBe(10);
    expect(submitted.body.data.percentage).toBe(100);
    expect(submitted.body.data.passed).toBe(true);

    const again = await student.post(`/api/tests/${testId}/submit`).send({
      answers: [
        { questionIndex: 0, selectedOption: 0 },
        { questionIndex: 1, selectedOption: 1 },
      ],
    });
    expect(again.status).toBe(409);
    expect(await TestAttempt.countDocuments({ test: testId })).toBe(1);
  });

  test('TEST-05 expired submissions are rejected', async () => {
    const { student, courseId, testId } = await setup();
    await student.post('/api/enrollments').send({ courseId });
    await student.post(`/api/tests/${testId}/start`);
    await TestAttempt.updateOne({ test: testId }, { expiresAt: new Date(Date.now() - 60 * 1000) });
    const response = await student.post(`/api/tests/${testId}/submit`).send({
      answers: [{ questionIndex: 0, selectedOption: 1 }],
    });
    expect(response.status).toBe(400);
    const attempt = await TestAttempt.findOne({ test: testId });
    expect(attempt.status).toBe('expired');
    expect(attempt.score).toBe(0);
  });

  test('TEST-06 a student cannot view another student result', async () => {
    const { student, other, courseId, testId } = await setup();
    await student.post('/api/enrollments').send({ courseId });
    await student.post(`/api/tests/${testId}/start`);
    const submitted = await student.post(`/api/tests/${testId}/submit`).send({
      answers: [{ questionIndex: 0, selectedOption: 1 }],
    });
    const result = await other.get(`/api/tests/attempts/${submitted.body.data.attemptId}/result`);
    expect(result.status).toBe(403);
    const own = await student.get(`/api/tests/attempts/${submitted.body.data.attemptId}/result`);
    expect(own.status).toBe(200);
    expect(own.body.data.questions[0].correctAnswer).toBe(1);
  });

  test('TEST-07 inactive tests are hidden and an invalid answer index is rejected', async () => {
    const { admin, student, courseId, testId } = await setup();
    await student.post('/api/enrollments').send({ courseId });
    await admin.patch(`/api/admin/tests/${testId}/status`).send({ status: 'inactive' });
    const available = await student.get('/api/tests/available');
    expect(available.body.data).toHaveLength(0);
    await admin.patch(`/api/admin/tests/${testId}/status`).send({ status: 'active' });
    await student.post(`/api/tests/${testId}/start`);
    const invalid = await student.post(`/api/tests/${testId}/submit`).send({
      answers: [{ questionIndex: 0, selectedOption: 9 }],
    });
    expect(invalid.status).toBe(400);
  });

  test('TEST-08 admin can list submissions', async () => {
    const { admin, student, courseId, testId } = await setup();
    await student.post('/api/enrollments').send({ courseId });
    await student.post(`/api/tests/${testId}/start`);
    await student.post(`/api/tests/${testId}/submit`).send({
      answers: [{ questionIndex: 0, selectedOption: 1 }],
    });
    const submissions = await admin.get(`/api/admin/tests/${testId}/submissions`);
    expect(submissions.status).toBe(200);
    expect(submissions.body.data.submissions).toHaveLength(1);
    expect(submissions.body.data.submissions[0].student.email).toBe('asha@example.com');
  });
});
