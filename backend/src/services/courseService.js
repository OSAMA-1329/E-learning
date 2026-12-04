const mongoose = require('mongoose');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Test = require('../models/Test');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { getPagination, buildSearch, pageMeta } = require('../utils/pagination');
const { withTransaction } = require('../utils/transaction');
const { calculateProgress } = require('../utils/progress');

function mapLesson(lesson) {
  return {
    id: lesson._id,
    title: lesson.title,
    content: lesson.content,
    order: lesson.order,
  };
}

function mapCourse(course, extras = {}) {
  return {
    id: course._id,
    title: course.title,
    description: course.description,
    thumbnail: course.thumbnail || '',
    status: course.status,
    lessons: (course.lessons || []).map(mapLesson),
    createdBy: course.createdBy,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
    ...extras,
  };
}

function normalizeLessons(lessons = []) {
  if (!Array.isArray(lessons)) throw new ApiError(400, 'Lessons must be an array');
  return lessons.map((lesson, index) => {
    const title = String(lesson.title || '').trim();
    const content = String(lesson.content || '').trim();
    if (title.length < 2) throw new ApiError(400, 'Each lesson needs a title');
    if (!content) throw new ApiError(400, 'Each lesson needs content');
    const normalized = { title, content, order: index + 1 };
    if (lesson._id) {
      if (!mongoose.Types.ObjectId.isValid(lesson._id)) throw new ApiError(400, 'Invalid lesson id');
      normalized._id = lesson._id;
    }
    return normalized;
  });
}

function normalizeThumbnail(thumbnail) {
  if (!thumbnail) return '';
  const value = String(thumbnail).trim();
  if (!/^https?:\/\/\S+$/i.test(value)) throw new ApiError(400, 'Thumbnail must be an http or https URL');
  return value;
}

async function assertCreator(userId) {
  const creator = await User.findById(userId);
  if (!creator) throw new ApiError(400, 'Course creator was not found');
  return creator;
}

async function syncEnrollmentProgress(course, session) {
  let query = Enrollment.find({ course: course._id });
  if (session) query = query.session(session);
  const enrollments = await query;
  for (const enrollment of enrollments) {
    const next = calculateProgress(enrollment.completedLessonIds, course.lessons);
    enrollment.progress = next.progress;
    enrollment.status = next.status;
    await enrollment.save(session ? { session } : undefined);
  }
}

async function createCourse(payload, user) {
  await assertCreator(user._id);
  const course = await Course.create({
    title: payload.title,
    description: payload.description,
    thumbnail: normalizeThumbnail(payload.thumbnail),
    status: payload.status || 'active',
    lessons: normalizeLessons(payload.lessons || []),
    createdBy: user._id,
  });
  return mapCourse(course);
}

async function listAdminCourses(query) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};
  if (query.status === 'active' || query.status === 'inactive') filter.status = query.status;
  const search = buildSearch(query.search, ['title', 'description']);
  if (search) Object.assign(filter, search);

  const [total, courses] = await Promise.all([
    Course.countDocuments(filter),
    Course.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);

  const ids = courses.map((course) => course._id);
  const [enrollmentCounts, testCounts] = await Promise.all([
    Enrollment.aggregate([
      { $match: { course: { $in: ids } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    Test.aggregate([
      { $match: { course: { $in: ids } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
  ]);
  const enrollmentMap = new Map(enrollmentCounts.map((row) => [String(row._id), row.count]));
  const testMap = new Map(testCounts.map((row) => [String(row._id), row.count]));

  return {
    items: courses.map((course) =>
      mapCourse(course, {
        enrollmentCount: enrollmentMap.get(String(course._id)) || 0,
        testCount: testMap.get(String(course._id)) || 0,
      })
    ),
    pagination: pageMeta(page, limit, total),
  };
}

async function getAdminCourse(id) {
  const course = await Course.findById(id).populate('createdBy', 'name email role');
  if (!course) throw new ApiError(404, 'Course not found');
  return mapCourse(course, {
    createdBy: course.createdBy
      ? { id: course.createdBy._id, name: course.createdBy.name, email: course.createdBy.email }
      : course.createdBy,
  });
}

async function updateCourse(id, payload) {
  const course = await Course.findById(id);
  if (!course) throw new ApiError(404, 'Course not found');
  course.title = payload.title;
  course.description = payload.description;
  course.thumbnail = normalizeThumbnail(payload.thumbnail);
  course.status = payload.status || course.status;
  course.lessons = normalizeLessons(payload.lessons || []);
  await course.save();
  await syncEnrollmentProgress(course, null);
  return mapCourse(course);
}

async function updateCourseStatus(id, status) {
  const course = await Course.findByIdAndUpdate(id, { status }, { new: true, runValidators: true });
  if (!course) throw new ApiError(404, 'Course not found');
  return mapCourse(course);
}

async function deleteCourse(id) {
  return withTransaction(async (session) => {
    const courseQuery = Course.findById(id);
    const enrollmentQuery = Enrollment.countDocuments({ course: id });
    const testQuery = Test.countDocuments({ course: id });
    const course = await (session ? courseQuery.session(session) : courseQuery);
    if (!course) throw new ApiError(404, 'Course not found');
    const [enrollments, tests] = await Promise.all([
      session ? enrollmentQuery.session(session) : enrollmentQuery,
      session ? testQuery.session(session) : testQuery,
    ]);
    if (enrollments > 0 || tests > 0) {
      throw new ApiError(
        409,
        'This course cannot be deleted while enrollments or tests exist. Deactivate it instead.'
      );
    }
    await course.deleteOne(session ? { session } : undefined);
    return { id };
  });
}

async function listCourseStudents(courseId) {
  const course = await Course.findById(courseId);
  if (!course) throw new ApiError(404, 'Course not found');
  const enrollments = await Enrollment.find({ course: courseId })
    .sort({ enrolledAt: -1 })
    .populate('student', 'name email isActive createdAt');

  return {
    course: { id: course._id, title: course.title },
    students: enrollments.map((enrollment) => ({
      enrollmentId: enrollment._id,
      progress: enrollment.progress,
      status: enrollment.status,
      enrolledAt: enrollment.enrolledAt,
      student: enrollment.student
        ? {
            id: enrollment.student._id,
            name: enrollment.student.name,
            email: enrollment.student.email,
            isActive: enrollment.student.isActive,
          }
        : null,
    })),
  };
}

async function listActiveCourses(query, user) {
  const { page, limit, skip } = getPagination(query);
  const filter = { status: 'active' };
  const search = buildSearch(query.search, ['title', 'description']);
  if (search) Object.assign(filter, search);

  const [total, courses] = await Promise.all([
    Course.countDocuments(filter),
    Course.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);
  const enrolled = await Enrollment.find({
    student: user._id,
    course: { $in: courses.map((course) => course._id) },
  }).select('course');
  const enrolledSet = new Set(enrolled.map((item) => String(item.course)));

  return {
    items: courses.map((course) => ({
      id: course._id,
      title: course.title,
      description: course.description,
      thumbnail: course.thumbnail || '',
      lessonCount: course.lessons.length,
      enrolled: enrolledSet.has(String(course._id)),
      createdAt: course.createdAt,
    })),
    pagination: pageMeta(page, limit, total),
  };
}

async function getStudentCourse(id, user) {
  const course = await Course.findById(id);
  if (!course || course.status !== 'active') throw new ApiError(404, 'Course not found');
  const enrollment = await Enrollment.findOne({ student: user._id, course: course._id });
  const tests = enrollment
    ? await Test.find({ course: course._id, status: 'active' }).select('title description duration passingPercentage questions')
    : [];

  const progress = enrollment ? calculateProgress(enrollment.completedLessonIds, course.lessons) : null;
  return {
    id: course._id,
    title: course.title,
    description: course.description,
    thumbnail: course.thumbnail || '',
    status: course.status,
    lessons: course.lessons
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((lesson) => ({
        id: lesson._id,
        title: lesson.title,
        order: lesson.order,
        content: enrollment ? lesson.content : undefined,
        completed: enrollment
          ? enrollment.completedLessonIds.some((lessonId) => String(lessonId) === String(lesson._id))
          : false,
      })),
    enrollment: enrollment
      ? {
          id: enrollment._id,
          progress: progress.progress,
          status: progress.status,
          enrolledAt: enrollment.enrolledAt,
        }
      : null,
    tests: tests.map((test) => ({
      id: test._id,
      title: test.title,
      description: test.description,
      duration: test.duration,
      passingPercentage: test.passingPercentage,
      questionCount: test.questions.length,
      totalMarks: test.questions.reduce((sum, question) => sum + question.points, 0),
    })),
  };
}

module.exports = {
  createCourse,
  listAdminCourses,
  getAdminCourse,
  updateCourse,
  updateCourseStatus,
  deleteCourse,
  listCourseStudents,
  listActiveCourses,
  getStudentCourse,
  mapCourse,
};
