const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { JWT_AUDIENCE, JWT_ISSUER } = require('../config/constants');

function parseExpiryMs(value) {
  const match = /^(\d+)([smhd])?$/.exec(String(value || '1d'));
  if (!match) return 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2] || 's';
  const multipliers = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return amount * multipliers[unit];
}

function createCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function signAccessToken(user, csrfToken) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, csrf: csrfToken },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithm: 'HS256',
    }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

function cookieBaseOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };
}

function setAuthCookie(res, token) {
  res.cookie('accessToken', token, {
    ...cookieBaseOptions(),
    maxAge: parseExpiryMs(process.env.JWT_EXPIRES_IN || '1d'),
  });
}

function clearAuthCookie(res) {
  res.clearCookie('accessToken', cookieBaseOptions());
}

module.exports = {
  createCsrfToken,
  signAccessToken,
  verifyAccessToken,
  setAuthCookie,
  clearAuthCookie,
};
