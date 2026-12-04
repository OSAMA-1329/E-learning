const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { calculateProgress } = require('../utils/progress');

function mapEnrollment(enrollment, course) {
  const progress = calculateProgress(enrollment.completedLessonIds, course?.lessons || []);
  return {
    id: enrollment._id,
    progress: progress.progress,
    status: progress.status,
    enrolledAt: enrollment.enrolledAt,
    course: course
      ? {
          id: course._id || course.id,
          title: course.title,
          description: course.description,
          thumbnail: course.thumbnail || '',
          status: course.status,
          lessonCount: course.lessons?.length || 0,
        }
      : null,
  };
}

async function enroll(student, courseId) {
  if (student.role !== 'student') throw new ApiError(403, 'Only students can enroll in courses');

  const course = await Course.findById(courseId);
  if (!course || course.status !== 'active') {
    throw new ApiError(400, 'This course is not available for enrollment');
  }

  const existingUser = await User.findById(student._id);
  if (!existingUser || !existingUser.isActive) throw new ApiError(401, 'Authentication required');

  try {
    const enrollment = await Enrollment.create({
      student: student._id,
      course: course._id,
      progress: 0,
      status: 'active',
      completedLessonIds: [],
    });
    return mapEnrollment(enrollment, course);
  } catch (error) {
    if (error.code === 11000) throw new ApiError(409, 'You are already enrolled in this course');
    throw error;
  }
}

async function listMine(student) {
  const enrollments = await Enrollment.find({ student: student._id })
    .sort({ enrolledAt: -1 })
    .populate('course');
  return enrollments
    .filter((enrollment) => enrollment.course)
    .map((enrollment) => mapEnrollment(enrollment, enrollment.course));
}

async function getMine(student, courseId) {
  const enrollment = await Enrollment.findOne({ student: student._id, course: courseId }).populate('course');
  if (!enrollment || !enrollment.course) throw new ApiError(404, 'Enrollment not found');
  return mapEnrollment(enrollment, enrollment.course);
}

async function completeLesson(student, courseId, lessonId) {
  const enrollment = await Enrollment.findOne({ student: student._id, course: courseId });
  if (!enrollment) throw new ApiError(403, 'Enroll in this course before updating progress');

  const course = await Course.findById(courseId);
  if (!course) throw new ApiError(404, 'Course not found');
  const lesson = course.lessons.id(lessonId);
  if (!lesson) throw new ApiError(404, 'Lesson not found');

  const already = enrollment.completedLessonIds.some((id) => String(id) === String(lessonId));
  if (!already) enrollment.completedLessonIds.push(lesson._id);
  const progress = calculateProgress(enrollment.completedLessonIds, course.lessons);
  enrollment.progress = progress.progress;
  enrollment.status = progress.status;
  await enrollment.save();
  return mapEnrollment(enrollment, course);
}

module.exports = { enroll, listMine, getMine, completeLesson };
