const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { listValidators } = require('../validators/courseValidators');
const { param } = require('express-validator');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.use(protect, authorize('admin'));
router.get('/', dashboardController.admin);

const studentRouter = express.Router();
studentRouter.use(protect, authorize('admin'));
studentRouter.get('/', listValidators, validate, dashboardController.students);
studentRouter.get('/:id', param('id').isMongoId().withMessage('Invalid id'), validate, dashboardController.studentDetail);

module.exports = { adminDashboardRoutes: router, adminStudentRoutes: studentRouter };
