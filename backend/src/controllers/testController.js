const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const testService = require('../services/testService');

const create = asyncHandler(async (req, res) => {
  const test = await testService.createTest(req.body, req.user);
  return sendSuccess(res, 201, 'Test created', test);
});

const list = asyncHandler(async (req, res) => {
  const data = await testService.listAdminTests(req.query);
  return sendSuccess(res, 200, 'Tests loaded', data);
});

const getOne = asyncHandler(async (req, res) => {
  const test = await testService.getAdminTest(req.params.id);
  return sendSuccess(res, 200, 'Test loaded', test);
});

const update = asyncHandler(async (req, res) => {
  const test = await testService.updateTest(req.params.id, req.body);
  return sendSuccess(res, 200, 'Test updated', test);
});

const updateStatus = asyncHandler(async (req, res) => {
  const test = await testService.updateTestStatus(req.params.id, req.body.status);
  return sendSuccess(res, 200, 'Test status updated', test);
});

const remove = asyncHandler(async (req, res) => {
  const data = await testService.deleteTest(req.params.id);
  return sendSuccess(res, 200, 'Test deleted', data);
});

const submissions = asyncHandler(async (req, res) => {
  const data = await testService.listSubmissions(req.params.id);
  return sendSuccess(res, 200, 'Submissions loaded', data);
});

const available = asyncHandler(async (req, res) => {
  const tests = await testService.listAvailable(req.user);
  return sendSuccess(res, 200, 'Available tests loaded', tests);
});

const mine = asyncHandler(async (req, res) => {
  const attempts = await testService.listMyAttempts(req.user);
  return sendSuccess(res, 200, 'Attempts loaded', attempts);
});

const detail = asyncHandler(async (req, res) => {
  const test = await testService.getStudentTest(req.params.id, req.user);
  return sendSuccess(res, 200, 'Test loaded', test);
});

const start = asyncHandler(async (req, res) => {
  const data = await testService.startTest(req.params.id, req.user);
  return sendSuccess(res, 200, data.resumed ? 'Test resumed' : 'Test started', data);
});

const submit = asyncHandler(async (req, res) => {
  const data = await testService.submitTest(req.params.id, req.user, {
    answers: req.body.answers,
  });
  return sendSuccess(res, 200, 'Test submitted', data);
});

const result = asyncHandler(async (req, res) => {
  const data = await testService.getResult(req.params.attemptId, req.user);
  return sendSuccess(res, 200, 'Result loaded', data);
});

module.exports = {
  create,
  list,
  getOne,
  update,
  updateStatus,
  remove,
  submissions,
  available,
  mine,
  detail,
  start,
  submit,
  result,
};
