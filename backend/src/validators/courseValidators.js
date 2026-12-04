const { body, param, query } = require('express-validator');

const objectId = (name, location = param) =>
  location(name).isMongoId().withMessage(`Invalid ${name}`);

const lessonRules = [
  body('lessons').optional().isArray({ max: 50 }).withMessage('A course can have at most 50 lessons'),
  body('lessons.*.title').optional().trim().isLength({ min: 2, max: 160 }).withMessage('Lesson title must be 2 to 160 characters'),
  body('lessons.*.content').optional().trim().isLength({ min: 1, max: 20000 }).withMessage('Lesson content is required'),
  body('lessons.*._id').optional().isMongoId().withMessage('Invalid lesson id'),
];

const courseBody = [
  body('title').trim().isLength({ min: 3, max: 140 }).withMessage('Title must be between 3 and 140 characters'),
  body('description').trim().isLength({ min: 10, max: 5000 }).withMessage('Description must be between 10 and 5000 characters'),
  body('thumbnail')
    .optional({ values: 'falsy' })
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Thumbnail must be an http or https URL'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Status must be active or inactive'),
  ...lessonRules,
];

const createCourseValidators = [...courseBody];
const updateCourseValidators = [objectId('id'), ...courseBody];
const courseIdValidators = [objectId('id')];
const statusValidators = [
  objectId('id'),
  body('status').isIn(['active', 'inactive']).withMessage('Status must be active or inactive'),
];
const listValidators = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('status').optional().isIn(['active', 'inactive', '']).withMessage('Invalid status filter'),
  query('search').optional().isString().isLength({ max: 80 }).withMessage('Search is too long'),
];

module.exports = {
  createCourseValidators,
  updateCourseValidators,
  courseIdValidators,
  statusValidators,
  listValidators,
};
