const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.get('/', protect, authorize('student'), dashboardController.student);

module.exports = router;
