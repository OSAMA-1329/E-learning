const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { createCsrfToken, signAccessToken, setAuthCookie, clearAuthCookie } = require('../utils/tokens');

async function registerStudent(payload) {
  const existing = await User.findOne({ email: payload.email });
  if (existing) throw new ApiError(409, 'An account with this email already exists');

  const user = await User.create({
    name: payload.name,
    email: payload.email,
    password: payload.password,
    role: 'student',
    isActive: true,
  });

  return issueSession(user);
}

async function login(payload) {
  const user = await User.findOne({ email: payload.email }).select('+password');
  if (!user) throw new ApiError(401, 'Invalid email or password');

  const matches = await user.comparePassword(payload.password);
  if (!matches) throw new ApiError(401, 'Invalid email or password');
  if (!user.isActive) throw new ApiError(403, 'This account has been deactivated');

  return issueSession(user);
}

function issueSession(user) {
  const csrfToken = createCsrfToken();
  const token = signAccessToken(user, csrfToken);
  return { user: user.toSafeObject(), csrfToken, token };
}

function attachSession(res, session) {
  setAuthCookie(res, session.token);
  return { user: session.user, csrfToken: session.csrfToken };
}

function logout(res) {
  clearAuthCookie(res);
}

module.exports = { registerStudent, login, attachSession, logout };
