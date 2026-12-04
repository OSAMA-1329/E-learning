const { param } = require('express-validator');

const enrollmentLessonValidators = [
  param('courseId').isMongoId().withMessage('Invalid course id'),
  param('lessonId').isMongoId().withMessage('Invalid lesson id'),
];

const courseParamValidators = [param('courseId').isMongoId().withMessage('Invalid course id')];

const enrollValidators = [
  require('express-validator').body('courseId').isMongoId().withMessage('A valid course is required'),
];

module.exports = { enrollmentLessonValidators, courseParamValidators, enrollValidators };
