const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const csrfProtect = require('../middleware/csrf');
const validate = require('../middleware/validate');
const validators = require('../validators/testValidators');
const testController = require('../controllers/testController');

const router = express.Router();

router.use(protect, authorize('admin'), csrfProtect);
router.get('/', validators.listValidators, validate, testController.list);
router.post('/', validators.createTestValidators, validate, testController.create);
router.get('/:id/submissions', validators.testIdValidators, validate, testController.submissions);
router.patch('/:id/status', validators.statusValidators, validate, testController.updateStatus);
router.get('/:id', validators.testIdValidators, validate, testController.getOne);
router.put('/:id', validators.updateTestValidators, validate, testController.update);
router.delete('/:id', validators.testIdValidators, validate, testController.remove);

module.exports = router;
