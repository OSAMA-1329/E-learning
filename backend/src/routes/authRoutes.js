const express = require('express');
const { protect } = require('../middleware/auth');
const csrfProtect = require('../middleware/csrf');
const validate = require('../middleware/validate');
const { authRateLimiter } = require('../middleware/rateLimiter');
const { registerValidators, loginValidators } = require('../validators/authValidators');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/register', authRateLimiter, registerValidators, validate, authController.register);
router.post('/login', authRateLimiter, loginValidators, validate, authController.login);
router.post('/logout', protect, csrfProtect, authController.logout);
router.get('/me', protect, authController.me);

module.exports = router;
