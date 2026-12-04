const { body, param, query } = require('express-validator');

const objectId = (name) => param(name).isMongoId().withMessage(`Invalid ${name}`);

const questionRules = [
  body('questions').isArray({ min: 1, max: 50 }).withMessage('Add between 1 and 50 questions'),
  body('questions.*.questionText').trim().isLength({ min: 5, max: 1000 }).withMessage('Question text must be 5 to 1000 characters'),
  body('questions.*.options').isArray({ min: 2, max: 6 }).withMessage('Each question needs 2 to 6 options'),
  body('questions.*.options.*').trim().isLength({ min: 1, max: 300 }).withMessage('Each option must be 1 to 300 characters'),
  body('questions.*.correctAnswer').isInt({ min: 0 }).withMessage('Select a correct answer'),
  body('questions.*.points').isInt({ min: 1, max: 100 }).withMessage('Points must be between 1 and 100'),
];

const testBody = [
  body('title').trim().isLength({ min: 3, max: 160 }).withMessage('Title must be between 3 and 160 characters'),
  body('description').trim().isLength({ min: 5, max: 2000 }).withMessage('Description must be between 5 and 2000 characters'),
  body('course').isMongoId().withMessage('A valid course is required'),
  body('duration').isInt({ min: 1, max: 300 }).withMessage('Duration must be between 1 and 300 minutes'),
  body('passingPercentage').optional().isFloat({ min: 0, max: 100 }).withMessage('Passing percentage must be between 0 and 100'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Status must be active or inactive'),
  ...questionRules,
];

const createTestValidators = [...testBody];
const updateTestValidators = [objectId('id'), ...testBody];
const testIdValidators = [objectId('id')];
const statusValidators = [
  objectId('id'),
  body('status').isIn(['active', 'inactive']).withMessage('Status must be active or inactive'),
];
const submitValidators = [
  objectId('id'),
  body('answers').isArray({ max: 50 }).withMessage('Answers must be an array'),
  body('answers.*.questionIndex').isInt({ min: 0 }).withMessage('Invalid question index'),
  body('answers.*.selectedOption').optional({ nullable: true }).isInt({ min: 0 }).withMessage('Invalid answer index'),
  body('score').custom(() => true),
  body('percentage').custom(() => true),
  body('correctAnswer').custom(() => true),
];
const attemptIdValidators = [param('attemptId').isMongoId().withMessage('Invalid attempt id')];
const listValidators = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('status').optional().isIn(['active', 'inactive', '']).withMessage('Invalid status filter'),
  query('search').optional().isString().isLength({ max: 80 }).withMessage('Search is too long'),
  query('course').optional().isMongoId().withMessage('Invalid course filter'),
];

module.exports = {
  createTestValidators,
  updateTestValidators,
  testIdValidators,
  statusValidators,
  submitValidators,
  attemptIdValidators,
  listValidators,
};
