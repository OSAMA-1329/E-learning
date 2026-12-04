const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { listValidators, courseIdValidators } = require('../validators/courseValidators');
const courseController = require('../controllers/courseController');

const router = express.Router();

router.use(protect, authorize('student', 'admin'));
router.get('/', listValidators, validate, courseController.browse);
router.get('/:id', courseIdValidators, validate, courseController.detail);

module.exports = router;
