const ApiError = require('../utils/ApiError');

function csrfProtect(req, res, next) {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next();

  const usesCookie = Boolean(req.cookies?.accessToken);
  if (!usesCookie && req.auth?.usedBearer) return next();

  const headerToken = req.get('x-csrf-token');
  if (!headerToken || !req.auth?.csrf || headerToken !== req.auth.csrf) {
    return next(new ApiError(403, 'Invalid CSRF token'));
  }
  return next();
}

module.exports = csrfProtect;
