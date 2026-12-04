const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
  next(new ApiError(404, 'Route not found'));
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors;

  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier';
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    if (fields.includes('email')) message = 'An account with this email already exists';
    else if (fields.includes('student') && fields.includes('course')) message = 'You are already enrolled in this course';
    else if (fields.includes('student') && fields.includes('test')) message = 'You have already attempted this test';
    else message = 'Duplicate record';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    errors = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    message = errors[0]?.message || 'Validation failed';
  }

  if (statusCode >= 500) {
    console.error(err);
    if (process.env.NODE_ENV === 'production') {
      message = 'Internal server error';
      errors = undefined;
    }
  }

  const body = { success: false, message };
  if (errors) body.errors = errors;
  if (err.data) body.data = err.data;
  return res.status(statusCode).json(body);
}

module.exports = { notFound, errorHandler };
