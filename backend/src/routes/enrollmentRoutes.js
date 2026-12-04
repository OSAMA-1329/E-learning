const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const csrfProtect = require('../middleware/csrf');
const validate = require('../middleware/validate');
const { enrollValidators, courseParamValidators, enrollmentLessonValidators } = require('../validators/enrollmentValidators');
const enrollmentController = require('../controllers/enrollmentController');

const router = express.Router();

router.use(protect, authorize('student'), csrfProtect);
router.post('/', enrollValidators, validate, enrollmentController.enroll);
router.get('/me', enrollmentController.mine);
router.get('/:courseId', courseParamValidators, validate, enrollmentController.one);
router.patch('/:courseId/lessons/:lessonId/complete', enrollmentLessonValidators, validate, enrollmentController.completeLesson);

module.exports = router;
