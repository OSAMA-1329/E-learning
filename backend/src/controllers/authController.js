const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const authService = require('../services/authService');

const register = asyncHandler(async (req, res) => {
  const session = await authService.registerStudent({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
  });
  const data = authService.attachSession(res, session);
  return sendSuccess(res, 201, 'Account created', data);
});

const login = asyncHandler(async (req, res) => {
  const session = await authService.login({
    email: req.body.email,
    password: req.body.password,
  });
  const data = authService.attachSession(res, session);
  return sendSuccess(res, 200, 'Logged in', data);
});

const logout = asyncHandler(async (req, res) => {
  authService.logout(res);
  return sendSuccess(res, 200, 'Logged out');
});

const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, 'Profile loaded', {
    user: req.user.toSafeObject(),
    csrfToken: req.auth.csrf,
  });
});

module.exports = { register, login, logout, me };
