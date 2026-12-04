function validateEnv() {
  const required = ['MONGODB_URI', 'JWT_SECRET', 'CLIENT_URL'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }
  if (String(process.env.JWT_SECRET).length < 16) {
    throw new Error('JWT_SECRET must be at least 16 characters');
  }
}

module.exports = { validateEnv };
