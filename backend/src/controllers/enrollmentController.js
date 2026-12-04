const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const enrollmentService = require('../services/enrollmentService');

const enroll = asyncHandler(async (req, res) => {
  const enrollment = await enrollmentService.enroll(req.user, req.body.courseId);
  return sendSuccess(res, 201, 'Enrolled in course', enrollment);
});

const mine = asyncHandler(async (req, res) => {
  const enrollments = await enrollmentService.listMine(req.user);
  return sendSuccess(res, 200, 'Enrollments loaded', enrollments);
});

const one = asyncHandler(async (req, res) => {
  const enrollment = await enrollmentService.getMine(req.user, req.params.courseId);
  return sendSuccess(res, 200, 'Enrollment loaded', enrollment);
});

const completeLesson = asyncHandler(async (req, res) => {
  const enrollment = await enrollmentService.completeLesson(req.user, req.params.courseId, req.params.lessonId);
  return sendSuccess(res, 200, 'Lesson marked complete', enrollment);
});

module.exports = { enroll, mine, one, completeLesson };
