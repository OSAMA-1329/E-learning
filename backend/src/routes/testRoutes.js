const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const csrfProtect = require('../middleware/csrf');
const validate = require('../middleware/validate');
const { testIdValidators, submitValidators, attemptIdValidators } = require('../validators/testValidators');
const testController = require('../controllers/testController');

const router = express.Router();

router.use(protect, authorize('student'), csrfProtect);
router.get('/available', testController.available);
router.get('/my-attempts', testController.mine);
router.get('/attempts/:attemptId/result', attemptIdValidators, validate, testController.result);
router.get('/:id', testIdValidators, validate, testController.detail);
router.post('/:id/start', testIdValidators, validate, testController.start);
router.post('/:id/submit', submitValidators, validate, testController.submit);

module.exports = router;
