const request = require('supertest');
const User = require('../models/User');
const createApp = require('../app');

const app = createApp();

async function createUser({ name, email, password, role }) {
  return User.create({
    name,
    email,
    password,
    role,
    isActive: true,
  });
}

async function loginAs(email, password) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').send({ email, password });
  return {
    agent,
    response,
    csrf: response.body.data?.csrfToken,
    user: response.body.data?.user,
  };
}

function authed(session) {
  return {
    get: (url) => session.agent.get(url).set('X-CSRF-Token', session.csrf),
    post: (url) => session.agent.post(url).set('X-CSRF-Token', session.csrf),
    put: (url) => session.agent.put(url).set('X-CSRF-Token', session.csrf),
    patch: (url) => session.agent.patch(url).set('X-CSRF-Token', session.csrf),
    delete: (url) => session.agent.delete(url).set('X-CSRF-Token', session.csrf),
  };
}

function sampleCourse(overrides = {}) {
  return {
    title: 'Layout Systems',
    description: 'A practical course about grids, spacing, and hierarchy for product interfaces.',
    thumbnail: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80',
    status: 'active',
    lessons: [
      { title: 'Grids', content: 'Start with columns and consistent spacing.', order: 1 },
      { title: 'Type', content: 'Use a limited type scale.', order: 2 },
    ],
    ...overrides,
  };
}

function sampleTest(courseId, overrides = {}) {
  return {
    title: 'Layout Quiz',
    description: 'Check the layout basics from the course.',
    course: courseId,
    duration: 20,
    passingPercentage: 50,
    status: 'active',
    questions: [
      {
        questionText: 'How many columns are commonly used for a desktop grid?',
        options: ['3', '12', '40'],
        correctAnswer: 1,
        points: 5,
      },
      {
        questionText: 'What improves a form the most?',
        options: ['Visible labels', 'Placeholder-only labels', 'Tiny gray text'],
        correctAnswer: 0,
        points: 5,
      },
    ],
    ...overrides,
  };
}

module.exports = { app, createUser, loginAs, authed, sampleCourse, sampleTest };
