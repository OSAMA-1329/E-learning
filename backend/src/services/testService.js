const mongoose = require('mongoose');
const Test = require('../models/Test');
const TestAttempt = require('../models/TestAttempt');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const ApiError = require('../utils/ApiError');
const { getPagination, buildSearch, pageMeta } = require('../utils/pagination');
const { gradeTest, isPassing } = require('../utils/gradeTest');
const { withTransaction } = require('../utils/transaction');
const { SUBMISSION_GRACE_MS } = require('../config/constants');

function totalMarks(questions) {
  return questions.reduce((sum, question) => sum + question.points, 0);
}

function normalizeQuestions(questions) {
  if (!Array.isArray(questions) || questions.length < 1) {
    throw new ApiError(400, 'Add at least one question');
  }
  return questions.map((question, index) => {
    const options = (question.options || []).map((option) => String(option).trim());
    const correctAnswer = Number(question.correctAnswer);
    const points = Number(question.points);
    if (!Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer >= options.length) {
      throw new ApiError(400, `Question ${index + 1} has an invalid correct answer`);
    }
    if (!Number.isInteger(points) || points < 1 || points > 100) {
      throw new ApiError(400, `Question ${index + 1} has invalid points`);
    }
    return {
      questionText: String(question.questionText || '').trim(),
      options,
      correctAnswer,
      points,
    };
  });
}

function questionsChanged(current, next) {
  if (current.length !== next.length) return true;
  return current.some((question, index) => {
    const other = next[index];
    return (
      question.questionText !== other.questionText ||
      question.correctAnswer !== other.correctAnswer ||
      question.points !== other.points ||
      question.options.length !== other.options.length ||
      question.options.some((option, optionIndex) => option !== other.options[optionIndex])
    );
  });
}

function mapAdminTest(test, extras = {}) {
  const course = test.course && test.course.title ? test.course : null;
  return {
    id: test._id,
    title: test.title,
    description: test.description,
    duration: test.duration,
    passingPercentage: test.passingPercentage,
    status: test.status,
    course: course
      ? { id: course._id, title: course.title, status: course.status }
      : test.course,
    questions: test.questions.map((question, index) => ({
      id: question._id,
      index,
      questionText: question.questionText,
      options: question.options,
      correctAnswer: question.correctAnswer,
      points: question.points,
    })),
    questionCount: test.questions.length,
    totalMarks: totalMarks(test.questions),
    createdAt: test.createdAt,
    updatedAt: test.updatedAt,
    ...extras,
  };
}

function toStudentQuestion(question, index) {
  return {
    index,
    questionText: question.questionText,
    options: question.options,
    points: question.points,
  };
}

function validateSubmittedAnswers(questions, answers) {
  if (!Array.isArray(answers)) throw new ApiError(400, 'Answers must be an array');
  const seen = new Set();
  const clean = [];

  answers.forEach((answer) => {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
      throw new ApiError(400, 'Invalid answer');
    }
    const questionIndex = answer.questionIndex;
    if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= questions.length) {
      throw new ApiError(400, 'Invalid question index');
    }
    if (seen.has(questionIndex)) throw new ApiError(400, 'Duplicate answer for a question');
    seen.add(questionIndex);

    if (answer.selectedOption === null || answer.selectedOption === undefined || answer.selectedOption === '') {
      return;
    }
    const selectedOption = answer.selectedOption;
    if (!Number.isInteger(selectedOption) || selectedOption < 0 || selectedOption >= questions[questionIndex].options.length) {
      throw new ApiError(400, 'Invalid answer index');
    }
    clean.push({ questionIndex, selectedOption });
  });

  return clean;
}

async function createTest(payload, user) {
  const course = await Course.findById(payload.course);
  if (!course) throw new ApiError(400, 'Selected course does not exist');

  const test = await Test.create({
    title: payload.title,
    description: payload.description,
    course: course._id,
    duration: Number(payload.duration),
    passingPercentage: payload.passingPercentage === undefined ? 50 : Number(payload.passingPercentage),
    questions: normalizeQuestions(payload.questions),
    status: payload.status || 'active',
    createdBy: user._id,
  });
  test.course = course;
  return mapAdminTest(test);
}

async function listAdminTests(query) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};
  if (query.status === 'active' || query.status === 'inactive') filter.status = query.status;
  if (query.course && mongoose.Types.ObjectId.isValid(query.course)) filter.course = query.course;
  const search = buildSearch(query.search, ['title', 'description']);
  if (search) Object.assign(filter, search);

  const [total, tests] = await Promise.all([
    Test.countDocuments(filter),
    Test.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('course', 'title status'),
  ]);
  const ids = tests.map((test) => test._id);
  const submissionCounts = await TestAttempt.aggregate([
    { $match: { test: { $in: ids }, status: { $in: ['submitted', 'expired'] } } },
    { $group: { _id: '$test', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(submissionCounts.map((row) => [String(row._id), row.count]));

  return {
    items: tests.map((test) =>
      mapAdminTest(test, { submissionCount: countMap.get(String(test._id)) || 0 })
    ),
    pagination: pageMeta(page, limit, total),
  };
}

async function getAdminTest(id) {
  const test = await Test.findById(id).populate('course', 'title status');
  if (!test) throw new ApiError(404, 'Test not found');
  const submissionCount = await TestAttempt.countDocuments({
    test: test._id,
    status: { $in: ['submitted', 'expired'] },
  });
  return mapAdminTest(test, { submissionCount });
}

async function updateTest(id, payload) {
  const test = await Test.findById(id);
  if (!test) throw new ApiError(404, 'Test not found');
  const course = await Course.findById(payload.course);
  if (!course) throw new ApiError(400, 'Selected course does not exist');

  const nextQuestions = normalizeQuestions(payload.questions);
  const attemptCount = await TestAttempt.countDocuments({ test: test._id });
  const contentLocked =
    questionsChanged(test.questions, nextQuestions) ||
    test.duration !== Number(payload.duration) ||
    String(test.course) !== String(course._id);

  if (attemptCount > 0 && contentLocked) {
    throw new ApiError(
      409,
      'Questions, duration, and course cannot change after students have started this test. You can still update the title, description, passing mark, or status.'
    );
  }

  test.title = payload.title;
  test.description = payload.description;
  test.passingPercentage = payload.passingPercentage === undefined ? test.passingPercentage : Number(payload.passingPercentage);
  test.status = payload.status || test.status;
  if (!contentLocked || attemptCount === 0) {
    test.course = course._id;
    test.duration = Number(payload.duration);
    test.questions = nextQuestions;
  }
  await test.save();
  test.course = course;
  return mapAdminTest(test);
}

async function updateTestStatus(id, status) {
  const test = await Test.findByIdAndUpdate(id, { status }, { new: true, runValidators: true }).populate('course', 'title status');
  if (!test) throw new ApiError(404, 'Test not found');
  return mapAdminTest(test);
}

async function deleteTest(id) {
  return withTransaction(async (session) => {
    const test = await (session ? Test.findById(id).session(session) : Test.findById(id));
    if (!test) throw new ApiError(404, 'Test not found');
    const attemptQuery = TestAttempt.countDocuments({ test: id });
    const attempts = await (session ? attemptQuery.session(session) : attemptQuery);
    if (attempts > 0) {
      throw new ApiError(409, 'This test cannot be deleted because attempts exist. Deactivate it instead.');
    }
    await test.deleteOne(session ? { session } : undefined);
    return { id };
  });
}

async function listSubmissions(testId) {
  const test = await Test.findById(testId).populate('course', 'title');
  if (!test) throw new ApiError(404, 'Test not found');
  const attempts = await TestAttempt.find({ test: testId, status: { $in: ['submitted', 'expired'] } })
    .sort({ submittedAt: -1 })
    .populate('student', 'name email');

  return {
    test: { id: test._id, title: test.title, course: test.course ? { id: test.course._id, title: test.course.title } : null },
    submissions: attempts.map((attempt) => ({
      id: attempt._id,
      score: attempt.score,
      totalMarks: attempt.totalMarks,
      percentage: attempt.percentage,
      passed: attempt.passed,
      status: attempt.status,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      student: attempt.student
        ? { id: attempt.student._id, name: attempt.student.name, email: attempt.student.email }
        : null,
    })),
  };
}

async function assertCanTake(test, student) {
  if (!test || test.status !== 'active') throw new ApiError(404, 'Test not found');
  const course = await Course.findById(test.course);
  if (!course || course.status !== 'active') throw new ApiError(404, 'Test not found');
  const enrollment = await Enrollment.findOne({ student: student._id, course: course._id });
  if (!enrollment) throw new ApiError(403, 'Enroll in the course before taking this test');
  return course;
}

function publicAttempt(attempt) {
  if (!attempt) return null;
  return {
    id: attempt._id,
    status: attempt.status,
    score: attempt.status === 'in_progress' ? undefined : attempt.score,
    totalMarks: attempt.status === 'in_progress' ? undefined : attempt.totalMarks,
    percentage: attempt.status === 'in_progress' ? undefined : attempt.percentage,
    passed: attempt.status === 'in_progress' ? undefined : attempt.passed,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    submittedAt: attempt.submittedAt,
  };
}

async function listAvailable(student) {
  const enrollments = await Enrollment.find({ student: student._id }).select('course');
  const courseIds = enrollments.map((enrollment) => enrollment.course);
  const tests = await Test.find({ status: 'active', course: { $in: courseIds } })
    .populate('course', 'title status')
    .sort({ createdAt: -1 });
  const visible = tests.filter((test) => test.course && test.course.status === 'active');
  const attempts = await TestAttempt.find({
    student: student._id,
    test: { $in: visible.map((test) => test._id) },
  });
  const attemptMap = new Map(attempts.map((attempt) => [String(attempt.test), attempt]));

  return visible.map((test) => ({
    id: test._id,
    title: test.title,
    description: test.description,
    duration: test.duration,
    passingPercentage: test.passingPercentage,
    questionCount: test.questions.length,
    totalMarks: totalMarks(test.questions),
    course: { id: test.course._id, title: test.course.title },
    attempt: publicAttempt(attemptMap.get(String(test._id))),
  }));
}

async function getStudentTest(id, student) {
  const test = await Test.findById(id).populate('course', 'title status');
  await assertCanTake(test, student);
  const attempt = await TestAttempt.findOne({ student: student._id, test: test._id });
  const inProgress = attempt && attempt.status === 'in_progress' && attempt.expiresAt.getTime() + SUBMISSION_GRACE_MS >= Date.now();

  return {
    id: test._id,
    title: test.title,
    description: test.description,
    duration: test.duration,
    passingPercentage: test.passingPercentage,
    questionCount: test.questions.length,
    totalMarks: totalMarks(test.questions),
    course: { id: test.course._id, title: test.course.title },
    attempt: publicAttempt(attempt),
    questions: inProgress ? test.questions.map(toStudentQuestion) : undefined,
  };
}

async function startTest(id, student) {
  const test = await Test.findById(id);
  const course = await assertCanTake(test, student);
  const existing = await TestAttempt.findOne({ student: student._id, test: test._id });

  if (existing) {
    const stillOpen = existing.status === 'in_progress' && existing.expiresAt.getTime() + SUBMISSION_GRACE_MS >= Date.now();
    if (!stillOpen) {
      throw new ApiError(409, 'You have already attempted this test', { data: { attemptId: existing._id, status: existing.status } });
    }
    return {
      attemptId: existing._id,
      startedAt: existing.startedAt,
      expiresAt: existing.expiresAt,
      serverNow: new Date(),
      resumed: true,
      test: {
        id: test._id,
        title: test.title,
        duration: test.duration,
        passingPercentage: test.passingPercentage,
        course: { id: course._id, title: course.title },
        questions: test.questions.map(toStudentQuestion),
      },
    };
  }

  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + test.duration * 60 * 1000);
  try {
    const attempt = await TestAttempt.create({
      student: student._id,
      test: test._id,
      course: course._id,
      startedAt,
      expiresAt,
      status: 'in_progress',
      totalMarks: totalMarks(test.questions),
    });
    return {
      attemptId: attempt._id,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      serverNow: new Date(),
      resumed: false,
      test: {
        id: test._id,
        title: test.title,
        duration: test.duration,
        passingPercentage: test.passingPercentage,
        course: { id: course._id, title: course.title },
        questions: test.questions.map(toStudentQuestion),
      },
    };
  } catch (error) {
    if (error.code === 11000) {
      const raced = await TestAttempt.findOne({ student: student._id, test: test._id });
      if (raced && raced.status === 'in_progress' && raced.expiresAt > new Date()) {
        return startTest(id, student);
      }
      throw new ApiError(409, 'You have already attempted this test');
    }
    throw error;
  }
}

async function expireAttempt(attempt, test) {
  const marks = totalMarks(test.questions);
  attempt.status = 'expired';
  attempt.submittedAt = new Date();
  attempt.score = 0;
  attempt.totalMarks = marks;
  attempt.percentage = 0;
  attempt.passed = false;
  attempt.answers = [];
  await attempt.save();
  return attempt;
}

async function submitTest(id, student, payload) {
  const test = await Test.findById(id);
  if (!test) throw new ApiError(404, 'Test not found');
  const cleanAnswers = validateSubmittedAnswers(test.questions, payload.answers || []);
  const graded = gradeTest(test.questions, cleanAnswers);
  const passed = isPassing(graded.percentage, test.passingPercentage);
  const now = new Date();
  const deadline = new Date(now.getTime() - SUBMISSION_GRACE_MS);

  const updated = await TestAttempt.findOneAndUpdate(
    {
      student: student._id,
      test: test._id,
      status: 'in_progress',
      expiresAt: { $gte: deadline },
    },
    {
      $set: {
        answers: cleanAnswers,
        score: graded.score,
        totalMarks: graded.totalMarks,
        percentage: graded.percentage,
        passed,
        submittedAt: now,
        status: 'submitted',
      },
    },
    { new: true }
  );

  if (updated) {
    return {
      attemptId: updated._id,
      score: updated.score,
      totalMarks: updated.totalMarks,
      percentage: updated.percentage,
      passed: updated.passed,
      status: updated.status,
      submittedAt: updated.submittedAt,
    };
  }

  const existing = await TestAttempt.findOne({ student: student._id, test: test._id });
  if (!existing) throw new ApiError(400, 'Start the test before submitting answers');
  if (existing.status === 'submitted' || existing.status === 'expired') {
    throw new ApiError(409, 'This test has already been submitted');
  }
  if (existing.expiresAt.getTime() < deadline.getTime()) {
    await expireAttempt(existing, test);
    throw new ApiError(400, 'The test deadline has passed');
  }
  throw new ApiError(409, 'This test has already been submitted');
}

async function listMyAttempts(student) {
  const attempts = await TestAttempt.find({ student: student._id })
    .sort({ createdAt: -1 })
    .populate('test', 'title passingPercentage duration')
    .populate('course', 'title');

  return attempts.map((attempt) => ({
    id: attempt._id,
    status: attempt.status,
    score: attempt.score,
    totalMarks: attempt.totalMarks,
    percentage: attempt.percentage,
    passed: attempt.passed,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    expiresAt: attempt.expiresAt,
    test: attempt.test ? { id: attempt.test._id, title: attempt.test.title, passingPercentage: attempt.test.passingPercentage } : null,
    course: attempt.course ? { id: attempt.course._id, title: attempt.course.title } : null,
  }));
}

async function getResult(attemptId, user) {
  const attempt = await TestAttempt.findById(attemptId).populate('test').populate('course', 'title');
  if (!attempt || !attempt.test) throw new ApiError(404, 'Result not found');
  const isOwner = String(attempt.student) === String(user._id);
  if (!isOwner && user.role !== 'admin') throw new ApiError(403, 'You cannot view this result');
  if (attempt.status === 'in_progress') throw new ApiError(400, 'This attempt has not been submitted');

  const review = attempt.status === 'submitted'
    ? gradeTest(attempt.test.questions, attempt.answers).review
    : attempt.test.questions.map((question, index) => ({
        index,
        questionText: question.questionText,
        options: question.options,
        selectedOption: null,
        correctAnswer: question.correctAnswer,
        isCorrect: false,
        points: question.points,
        awarded: 0,
      }));

  return {
    id: attempt._id,
    status: attempt.status,
    score: attempt.score,
    totalMarks: attempt.totalMarks,
    percentage: attempt.percentage,
    passed: attempt.passed,
    passingPercentage: attempt.test.passingPercentage,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    test: { id: attempt.test._id, title: attempt.test.title },
    course: attempt.course ? { id: attempt.course._id, title: attempt.course.title } : null,
    studentId: attempt.student,
    questions: review,
  };
}

module.exports = {
  createTest,
  listAdminTests,
  getAdminTest,
  updateTest,
  updateTestStatus,
  deleteTest,
  listSubmissions,
  listAvailable,
  getStudentTest,
  startTest,
  submitTest,
  listMyAttempts,
  getResult,
  normalizeQuestions,
  validateSubmittedAnswers,
};
