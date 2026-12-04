const User = require('../models/User');
const Course = require('../models/Course');
const Test = require('../models/Test');
const TestAttempt = require('../models/TestAttempt');
const Enrollment = require('../models/Enrollment');
const { calculateProgress } = require('../utils/progress');

async function adminDashboard() {
  const [students, courses, tests, attempts, recentEnrollments, recentSubmissions] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    Course.countDocuments(),
    Test.countDocuments(),
    TestAttempt.countDocuments(),
    Enrollment.find().sort({ enrolledAt: -1 }).limit(6).populate('student', 'name email').populate('course', 'title'),
    TestAttempt.find({ status: { $in: ['submitted', 'expired'] } })
      .sort({ submittedAt: -1 })
      .limit(6)
      .populate('student', 'name email')
      .populate('test', 'title'),
  ]);

  return {
    stats: {
      students,
      courses,
      tests,
      attempts,
    },
    recentEnrollments: recentEnrollments.map((enrollment) => ({
      id: enrollment._id,
      enrolledAt: enrollment.enrolledAt,
      progress: enrollment.progress,
      status: enrollment.status,
      student: enrollment.student ? { id: enrollment.student._id, name: enrollment.student.name, email: enrollment.student.email } : null,
      course: enrollment.course ? { id: enrollment.course._id, title: enrollment.course.title } : null,
    })),
    recentSubmissions: recentSubmissions.map((attempt) => ({
      id: attempt._id,
      score: attempt.score,
      totalMarks: attempt.totalMarks,
      percentage: attempt.percentage,
      passed: attempt.passed,
      status: attempt.status,
      submittedAt: attempt.submittedAt,
      student: attempt.student ? { id: attempt.student._id, name: attempt.student.name, email: attempt.student.email } : null,
      test: attempt.test ? { id: attempt.test._id, title: attempt.test.title } : null,
    })),
  };
}

async function studentDashboard(student) {
  const enrollments = await Enrollment.find({ student: student._id }).populate('course', 'title lessons status thumbnail');
  const attempts = await TestAttempt.find({ student: student._id })
    .sort({ createdAt: -1 })
    .limit(6)
    .populate('test', 'title passingPercentage')
    .populate('course', 'title');

  const summaries = enrollments
    .filter((enrollment) => enrollment.course)
    .map((enrollment) => {
      const progress = calculateProgress(enrollment.completedLessonIds, enrollment.course.lessons);
      return {
        id: enrollment._id,
        progress: progress.progress,
        status: progress.status,
        enrolledAt: enrollment.enrolledAt,
        course: {
          id: enrollment.course._id,
          title: enrollment.course.title,
          thumbnail: enrollment.course.thumbnail || '',
        },
      };
    });

  const courseIds = enrollments.map((enrollment) => enrollment.course?._id).filter(Boolean);
  const availableTests = await Test.countDocuments({ status: 'active', course: { $in: courseIds } });
  const completed = summaries.filter((item) => item.status === 'completed').length;
  const averageProgress = summaries.length
    ? Math.round(summaries.reduce((sum, item) => sum + item.progress, 0) / summaries.length)
    : 0;

  const activities = [
    ...summaries.map((item) => ({
      type: 'enrollment',
      at: item.enrolledAt,
      title: `Enrolled in ${item.course.title}`,
      detail: `${item.progress}% progress`,
    })),
    ...attempts
      .filter((attempt) => attempt.submittedAt)
      .map((attempt) => ({
        type: 'attempt',
        at: attempt.submittedAt,
        title: attempt.test ? attempt.test.title : 'Test',
        detail: attempt.status === 'expired' ? 'Expired' : `${attempt.percentage}%`,
      })),
  ]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 6);

  return {
    student: { id: student._id, name: student.name },
    stats: {
      enrolledCourses: summaries.length,
      completedCourses: completed,
      averageProgress,
      availableTests,
    },
    courses: summaries.slice(0, 4),
    recentResults: attempts
      .filter((attempt) => attempt.status !== 'in_progress')
      .slice(0, 5)
      .map((attempt) => ({
        id: attempt._id,
        percentage: attempt.percentage,
        score: attempt.score,
        totalMarks: attempt.totalMarks,
        passed: attempt.passed,
        status: attempt.status,
        submittedAt: attempt.submittedAt,
        test: attempt.test ? { id: attempt.test._id, title: attempt.test.title } : null,
        course: attempt.course ? { id: attempt.course._id, title: attempt.course.title } : null,
      })),
    activities,
  };
}

async function listStudents(query) {
  const { getPagination, buildSearch, pageMeta } = require('../utils/pagination');
  const { page, limit, skip } = getPagination(query);
  const filter = { role: 'student' };
  const search = buildSearch(query.search, ['name', 'email']);
  if (search) Object.assign(filter, search);
  const [total, students] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);
  const ids = students.map((student) => student._id);
  const counts = await Enrollment.aggregate([
    { $match: { student: { $in: ids } } },
    { $group: { _id: '$student', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((row) => [String(row._id), row.count]));
  return {
    items: students.map((student) => ({
      ...student.toSafeObject(),
      enrollmentCount: countMap.get(String(student._id)) || 0,
    })),
    pagination: pageMeta(page, limit, total),
  };
}

async function getStudentDetail(id) {
  const student = await User.findOne({ _id: id, role: 'student' });
  if (!student) {
    const ApiError = require('../utils/ApiError');
    throw new ApiError(404, 'Student not found');
  }
  const [enrollments, attempts] = await Promise.all([
    Enrollment.find({ student: student._id }).sort({ enrolledAt: -1 }).populate('course', 'title status lessons'),
    TestAttempt.find({ student: student._id }).sort({ createdAt: -1 }).populate('test', 'title').populate('course', 'title'),
  ]);

  return {
    student: student.toSafeObject(),
    enrollments: enrollments.map((enrollment) => {
      const progress = calculateProgress(enrollment.completedLessonIds, enrollment.course?.lessons || []);
      return {
        id: enrollment._id,
        progress: progress.progress,
        status: progress.status,
        enrolledAt: enrollment.enrolledAt,
        course: enrollment.course ? { id: enrollment.course._id, title: enrollment.course.title, status: enrollment.course.status } : null,
      };
    }),
    attempts: attempts.map((attempt) => ({
      id: attempt._id,
      status: attempt.status,
      score: attempt.score,
      totalMarks: attempt.totalMarks,
      percentage: attempt.percentage,
      passed: attempt.passed,
      submittedAt: attempt.submittedAt,
      startedAt: attempt.startedAt,
      test: attempt.test ? { id: attempt.test._id, title: attempt.test.title } : null,
      course: attempt.course ? { id: attempt.course._id, title: attempt.course.title } : null,
    })),
  };
}

module.exports = { adminDashboard, studentDashboard, listStudents, getStudentDetail };
