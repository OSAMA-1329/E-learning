const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/authRoutes');
const adminCourseRoutes = require('./routes/adminCourseRoutes');
const courseRoutes = require('./routes/courseRoutes');
const enrollmentRoutes = require('./routes/enrollmentRoutes');
const adminTestRoutes = require('./routes/adminTestRoutes');
const testRoutes = require('./routes/testRoutes');
const { adminDashboardRoutes, adminStudentRoutes } = require('./routes/adminDashboardRoutes');
const studentDashboardRoutes = require('./routes/studentDashboardRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'Harvee E-Learning API is running', data: { status: 'ok' } });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin/dashboard', adminDashboardRoutes);
  app.use('/api/admin/courses', adminCourseRoutes);
  app.use('/api/admin/tests', adminTestRoutes);
  app.use('/api/admin/students', adminStudentRoutes);
  app.use('/api/courses', courseRoutes);
  app.use('/api/enrollments', enrollmentRoutes);
  app.use('/api/tests', testRoutes);
  app.use('/api/student/dashboard', studentDashboardRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
