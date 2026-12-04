require('dotenv').config();
const connectDB = require('../config/db');
const { validateEnv } = require('../config/env');
const User = require('../models/User');
const Course = require('../models/Course');
const Test = require('../models/Test');
const Enrollment = require('../models/Enrollment');
const TestAttempt = require('../models/TestAttempt');
const { gradeTest, isPassing } = require('../utils/gradeTest');

function requiredEnv(name) {
  if (!process.env[name]) throw new Error(`Missing ${name}`);
  return process.env[name];
}

async function upsertUser({ name, email, password, role }) {
  let user = await User.findOne({ email }).select('+password');
  if (!user) {
    user = await User.create({ name, email, password, role, isActive: true });
    return user;
  }
  user.name = name;
  user.role = role;
  user.isActive = true;
  user.password = password;
  await user.save();
  return user;
}

async function seed() {
  validateEnv();
  await connectDB();

  const admin = await upsertUser({
    // name: process.env.ADMIN_NAME || 'Harvee Admin',
    // email: requiredEnv('ADMIN_EMAIL').toLowerCase(),
    // password: requiredEnv('ADMIN_PASSWORD'),
    name: "admin",
    email: "admin@gmail.com",
    password: "Osama@123",
    role: 'admin',
  });

  console.log(`Admin ready: ${admin.email}`);

  if (process.env.SEED_DEMO_DATA !== 'true') {
    console.log('Demo data skipped. Set SEED_DEMO_DATA=true to load sample courses and a student.');
    return;
  }

  const student = await upsertUser({
    // name: process.env.DEMO_STUDENT_NAME || 'Asha Student',
    // email: (process.env.DEMO_STUDENT_EMAIL || 'student@example.com').toLowerCase(),
    // password: requiredEnv('DEMO_STUDENT_PASSWORD'),
    name: "osama",
    email: "osama@gmail.com",
    password: "Osama@123",
    role: 'student',
  });

  const courseDefinitions = [
    {
      title: 'Brand Fundamentals',
      description: 'Learn how Harvee Designs builds memorable brand systems, from positioning to visual rules a team can actually use.',
      thumbnail: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80',
      lessons: [
        { title: 'What a brand is for', content: 'A brand is the set of decisions that make a studio recognizable. Start with the audience, the promise, and the work you will refuse.', order: 1 },
        { title: 'Color, type, and voice', content: 'Choose one primary color, one supporting neutral, and a type pairing. Write three sample sentences so the voice is as clear as the logo.', order: 2 },
        { title: 'Presenting the system', content: 'Show the mark, a business card, a social template, and a website header. Clients understand a system when they see it applied.', order: 3 },
      ],
    },
    {
      title: 'UI Design for the Web',
      description: 'Practice layout, spacing, and accessible interface patterns used in modern learning products and client dashboards.',
      thumbnail: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80',
      lessons: [
        { title: 'Layout grids', content: 'Use a 12-column grid on desktop and a single column on small screens. Align related actions and keep form labels visible.', order: 1 },
        { title: 'Accessible contrast', content: 'Body text should meet WCAG AA contrast. Do not rely on color alone to show a correct or incorrect exam answer.', order: 2 },
      ],
    },
    {
      title: 'Client Communication',
      description: 'A practical course on scoping, feedback rounds, and keeping a design project moving without surprise revisions.',
      thumbnail: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80',
      status: 'inactive',
      lessons: [
        { title: 'Writing a clear scope', content: 'List deliverables, rounds of feedback, and what is out of scope before the kickoff call.', order: 1 },
      ],
    },
  ];

  const courses = [];
  for (const definition of courseDefinitions) {
    let course = await Course.findOne({ title: definition.title });
    if (!course) {
      course = await Course.create({ ...definition, status: definition.status || 'active', createdBy: admin._id });
    } else {
      course.description = definition.description;
      course.thumbnail = definition.thumbnail;
      course.status = definition.status || 'active';
      course.lessons = definition.lessons;
      course.createdBy = admin._id;
      await course.save();
    }
    courses.push(course);
  }

  const [brandCourse, uiCourse] = courses;

  const testDefinitions = [
    {
      title: 'Brand Fundamentals Check',
      description: 'A short check on brand purpose, color, and presentation.',
      course: brandCourse._id,
      duration: 15,
      passingPercentage: 60,
      status: 'active',
      questions: [
        {
          questionText: 'What should a brand system help a team do?',
          options: ['Make every project look unrelated', 'Make decisions that stay recognizable', 'Avoid writing anything down', 'Replace the client brief'],
          correctAnswer: 1,
          points: 5,
        },
        {
          questionText: 'Which set is the most useful starting point for a visual identity?',
          options: ['Ten competing logos', 'One primary color, a neutral, and a type pairing', 'Only a tagline', 'A stock photo library'],
          correctAnswer: 1,
          points: 5,
        },
        {
          questionText: 'Why show applied mockups in a brand presentation?',
          options: ['Clients can see the system in use', 'It hides weak logo work', 'It removes the need for a palette', 'It replaces the contract'],
          correctAnswer: 0,
          points: 5,
        },
      ],
    },
    {
      title: 'UI Layout Check',
      description: 'Questions on grids and accessible interface choices.',
      course: uiCourse._id,
      duration: 10,
      passingPercentage: 50,
      status: 'active',
      questions: [
        {
          questionText: 'What is a practical desktop layout for a dashboard?',
          options: ['A 12-column grid', 'Random absolute positions', 'One fixed 200px page', 'Text without headings'],
          correctAnswer: 0,
          points: 10,
        },
        {
          questionText: 'How should a correct exam answer be indicated?',
          options: ['Color only', 'Color plus text or an icon', 'A hidden tooltip', 'It should never be indicated'],
          correctAnswer: 1,
          points: 10,
        },
      ],
    },
  ];

  const tests = [];
  for (const definition of testDefinitions) {
    let test = await Test.findOne({ title: definition.title });
    if (!test) {
      test = await Test.create({ ...definition, createdBy: admin._id });
    } else {
      const attempts = await TestAttempt.countDocuments({ test: test._id });
      test.description = definition.description;
      test.passingPercentage = definition.passingPercentage;
      test.status = definition.status;
      if (attempts === 0) {
        test.duration = definition.duration;
        test.questions = definition.questions;
        test.course = definition.course;
      }
      test.createdBy = admin._id;
      await test.save();
    }
    tests.push(test);
  }

  let enrollment = await Enrollment.findOne({ student: student._id, course: brandCourse._id });
  if (!enrollment) {
    enrollment = await Enrollment.create({
      student: student._id,
      course: brandCourse._id,
      completedLessonIds: [brandCourse.lessons[0]._id],
      progress: 33,
      status: 'active',
    });
  }

  const brandTest = tests[0];
  const existingAttempt = await TestAttempt.findOne({ student: student._id, test: brandTest._id });
  if (!existingAttempt) {
    const answers = [
      { questionIndex: 0, selectedOption: 1 },
      { questionIndex: 1, selectedOption: 1 },
      { questionIndex: 2, selectedOption: 0 },
    ];
    const graded = gradeTest(brandTest.questions, answers);
    const startedAt = new Date(Date.now() - 20 * 60 * 1000);
    await TestAttempt.create({
      student: student._id,
      test: brandTest._id,
      course: brandCourse._id,
      answers,
      score: graded.score,
      totalMarks: graded.totalMarks,
      percentage: graded.percentage,
      passed: isPassing(graded.percentage, brandTest.passingPercentage),
      startedAt,
      expiresAt: new Date(startedAt.getTime() + brandTest.duration * 60 * 1000),
      submittedAt: new Date(startedAt.getTime() + 8 * 60 * 1000),
      status: 'submitted',
    });
  }

  console.log(`Demo student ready: ${student.email}`);
  console.log('Sample courses and tests are ready.');
}

seed()
  .then(async () => {
    const mongoose = require('mongoose');
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(error.message);
    const mongoose = require('mongoose');
    await mongoose.disconnect().catch(() => { });
    process.exit(1);
  });
