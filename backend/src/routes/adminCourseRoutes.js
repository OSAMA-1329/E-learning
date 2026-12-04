const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const csrfProtect = require('../middleware/csrf');
const validate = require('../middleware/validate');
const validators = require('../validators/courseValidators');
const courseController = require('../controllers/courseController');

const router = express.Router();

router.use(protect, authorize('admin'), csrfProtect);
router.get('/', validators.listValidators, validate, courseController.list);
router.post('/', validators.createCourseValidators, validate, courseController.create);
router.get('/:id/students', validators.courseIdValidators, validate, courseController.students);
router.patch('/:id/status', validators.statusValidators, validate, courseController.updateStatus);
router.get('/:id', validators.courseIdValidators, validate, courseController.getOne);
router.put('/:id', validators.updateCourseValidators, validate, courseController.update);
router.delete('/:id', validators.courseIdValidators, validate, courseController.remove);

module.exports = router;
