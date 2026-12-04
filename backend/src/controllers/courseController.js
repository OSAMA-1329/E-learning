const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const courseService = require('../services/courseService');

const create = asyncHandler(async (req, res) => {
  const course = await courseService.createCourse(req.body, req.user);
  return sendSuccess(res, 201, 'Course created', course);
});

const list = asyncHandler(async (req, res) => {
  const data = await courseService.listAdminCourses(req.query);
  return sendSuccess(res, 200, 'Courses loaded', data);
});

const getOne = asyncHandler(async (req, res) => {
  const course = await courseService.getAdminCourse(req.params.id);
  return sendSuccess(res, 200, 'Course loaded', course);
});

const update = asyncHandler(async (req, res) => {
  const course = await courseService.updateCourse(req.params.id, req.body);
  return sendSuccess(res, 200, 'Course updated', course);
});

const updateStatus = asyncHandler(async (req, res) => {
  const course = await courseService.updateCourseStatus(req.params.id, req.body.status);
  return sendSuccess(res, 200, 'Course status updated', course);
});

const remove = asyncHandler(async (req, res) => {
  const data = await courseService.deleteCourse(req.params.id);
  return sendSuccess(res, 200, 'Course deleted', data);
});

const students = asyncHandler(async (req, res) => {
  const data = await courseService.listCourseStudents(req.params.id);
  return sendSuccess(res, 200, 'Enrolled students loaded', data);
});

const browse = asyncHandler(async (req, res) => {
  const data = await courseService.listActiveCourses(req.query, req.user);
  return sendSuccess(res, 200, 'Courses loaded', data);
});

const detail = asyncHandler(async (req, res) => {
  const data = await courseService.getStudentCourse(req.params.id, req.user);
  return sendSuccess(res, 200, 'Course loaded', data);
});

module.exports = { create, list, getOne, update, updateStatus, remove, students, browse, detail };
