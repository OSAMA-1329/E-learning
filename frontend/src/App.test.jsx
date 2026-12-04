import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

const mocks = vi.hoisted(() => ({
  auth: {
    user: null,
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
  },
  toast: { push: vi.fn() },
}));

vi.mock('./context/AuthContext', () => ({
  useAuth: () => mocks.auth,
  getErrorMessage: () => 'Request failed',
}));

vi.mock('./context/ToastContext', () => ({
  useToast: () => mocks.toast,
}));

function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><App /></MemoryRouter>);
}

describe('application routes', () => {
  beforeEach(() => {
    mocks.auth.user = null;
    mocks.auth.loading = false;
  });

  afterEach(() => cleanup());

  it('shows the sign-in form on the login route', () => {
    renderAt('/login');
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected pages to login', () => {
    renderAt('/dashboard');
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('provides a registration form for new students', () => {
    renderAt('/register');
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
  });
});
