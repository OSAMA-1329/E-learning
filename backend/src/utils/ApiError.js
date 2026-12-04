class ApiError extends Error {
  constructor(statusCode, message, extras = {}) {
    super(message);
    this.statusCode = statusCode;
    this.errors = extras.errors;
    this.data = extras.data;
    this.isOperational = true;
  }
}

module.exports = ApiError;
