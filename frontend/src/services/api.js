import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

let csrfToken = '';

export function setCsrfToken(token) {
  csrfToken = token || '';
}

api.interceptors.request.use((config) => {
  if (csrfToken) config.headers['X-CSRF-Token'] = csrfToken;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isSessionProbe = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/me');
    if (error.response?.status === 401 && !isSessionProbe) {
      setCsrfToken('');
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error) {
  return error?.response?.data?.message || 'Something went wrong. Please try again.';
}

export default api;
