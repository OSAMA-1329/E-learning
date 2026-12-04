const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const dashboardService = require('../services/dashboardService');

const admin = asyncHandler(async (req, res) => {
  const data = await dashboardService.adminDashboard();
  return sendSuccess(res, 200, 'Dashboard loaded', data);
});

const student = asyncHandler(async (req, res) => {
  const data = await dashboardService.studentDashboard(req.user);
  return sendSuccess(res, 200, 'Dashboard loaded', data);
});

const students = asyncHandler(async (req, res) => {
  const data = await dashboardService.listStudents(req.query);
  return sendSuccess(res, 200, 'Students loaded', data);
});

const studentDetail = asyncHandler(async (req, res) => {
  const data = await dashboardService.getStudentDetail(req.params.id);
  return sendSuccess(res, 200, 'Student loaded', data);
});

module.exports = { admin, student, students, studentDetail };
