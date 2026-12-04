import api from './api';

export const authApi = {
  login: (payload) => api.post('/auth/login', payload),
  register: (payload) => api.post('/auth/register', payload),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const courseApi = {
  browse: (params) => api.get('/courses', { params }),
  detail: (id) => api.get(`/courses/${id}`),
  adminList: (params) => api.get('/admin/courses', { params }),
  adminGet: (id) => api.get(`/admin/courses/${id}`),
  create: (payload) => api.post('/admin/courses', payload),
  update: (id, payload) => api.put(`/admin/courses/${id}`, payload),
  setStatus: (id, status) => api.patch(`/admin/courses/${id}/status`, { status }),
  remove: (id) => api.delete(`/admin/courses/${id}`),
  students: (id) => api.get(`/admin/courses/${id}/students`),
};

export const enrollmentApi = {
  enroll: (courseId) => api.post('/enrollments', { courseId }),
  mine: () => api.get('/enrollments/me'),
  completeLesson: (courseId, lessonId) => api.patch(`/enrollments/${courseId}/lessons/${lessonId}/complete`),
};

export const testApi = {
  adminList: (params) => api.get('/admin/tests', { params }),
  adminGet: (id) => api.get(`/admin/tests/${id}`),
  create: (payload) => api.post('/admin/tests', payload),
  update: (id, payload) => api.put(`/admin/tests/${id}`, payload),
  setStatus: (id, status) => api.patch(`/admin/tests/${id}/status`, { status }),
  remove: (id) => api.delete(`/admin/tests/${id}`),
  submissions: (id) => api.get(`/admin/tests/${id}/submissions`),
  available: () => api.get('/tests/available'),
  detail: (id) => api.get(`/tests/${id}`),
  start: (id) => api.post(`/tests/${id}/start`),
  submit: (id, answers) => api.post(`/tests/${id}/submit`, { answers }),
  history: () => api.get('/tests/my-attempts'),
  result: (attemptId) => api.get(`/tests/attempts/${attemptId}/result`),
};

export const dashboardApi = {
  admin: () => api.get('/admin/dashboard'),
  student: () => api.get('/student/dashboard'),
  students: (params) => api.get('/admin/students', { params }),
  studentDetail: (id) => api.get(`/admin/students/${id}`),
};
