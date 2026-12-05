import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ApiError, ErrorCode } from '@/lib/api/errors';
import type { Me, Role } from '@/lib/api/types';

const router = { replace: vi.fn(), refresh: vi.fn() };
let search = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => search,
}));
vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn() }));

import { apiFetch } from '@/lib/api/client';
import { LoginForm } from './login-form';

function user(role: Role, mustChangePassword = false): Me {
  return {
    _id: 'u1',
    name: 'Sara',
    email: 'sara@example.com',
    role,
    status: 'active',
    preferredCurrency: 'USD',
    mustChangePassword,
  };
}

/** `/auth/login` runs `login`; any other call is a test failure. */
const notLoggedIn = new ApiError({
  statusCode: 401,
  code: ErrorCode.SessionExpired,
  message: 'Your session has expired',
});

/** `/auth/me` answers as a guest; `/auth/login` runs `login`; anything else fails the test. */
function backend(login: () => Promise<unknown>) {
  vi.mocked(apiFetch).mockImplementation((path: string) => {
    if (path === '/auth/me') return Promise.reject(notLoggedIn);
    if (path === '/auth/login') return login();
    return Promise.reject(new Error(`unexpected call to ${path}`));
  });
}

function loginFails(code: string, message: string, statusCode = 401) {
  backend(() => Promise.reject(new ApiError({ statusCode, code, message })));
}

function renderForm(query = '') {
  search = new URLSearchParams(query);
  return render(<LoginForm />);
}

async function submit(email = 'sara@example.com', password = 'Demo12345') {
  const u = userEvent.setup();
  if (email) await u.type(screen.getByLabelText('Email'), email);
  if (password) await u.type(screen.getByLabelText('Password'), password);
  await u.click(screen.getByRole('button', { name: 'Log in' }));
  return u;
}

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
  router.replace.mockReset();
  router.refresh.mockReset();
  backend(() => Promise.resolve({ user: user('user') }));
});

describe('LoginForm', () => {
  it('has labelled email and password inputs with autocomplete hints', async () => {
    const { container } = renderForm();
    expect(screen.getByLabelText('Email')).toHaveAttribute(
      'autocomplete',
      'email',
    );
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'autocomplete',
      'current-password',
    );
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'type',
      'password',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('logs in with the trimmed email and goes to the role landing page', async () => {
    renderForm();
    await submit('  sara@example.com ');
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(apiFetch).toHaveBeenCalledWith('/auth/login', {
      method: 'POST',
      json: { email: 'sara@example.com', password: 'Demo12345' },
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it.each(['jos\u00e9@example.com', '"sara smith"@example.com'])(
    'submits the backend-valid email %j',
    async (email) => {
      renderForm();
      await submit(email);
      await waitFor(() =>
        expect(apiFetch).toHaveBeenCalledWith('/auth/login', {
          method: 'POST',
          json: { email, password: 'Demo12345' },
        }),
      );
      expect(router.replace).toHaveBeenCalledWith('/');
    },
  );

  it.each([
    ['admin', '/admin'],
    ['airline_moderator', '/moderator/airline'],
    ['hotel_moderator', '/moderator/hotel'],
  ] as const)('sends a %s to %s', async (role, landing) => {
    backend(() => Promise.resolve({ user: user(role) }));
    renderForm();
    await submit();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(landing));
  });

  it('follows a same-site relative next (ACC-10)', async () => {
    renderForm(`next=${encodeURIComponent('/flights/f1?cabin=economy')}`);
    await submit();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/flights/f1?cabin=economy'),
    );
  });

  it.each([
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    'javascript:alert(1)',
    'http:evil.com',
  ])('ignores next=%s and falls back to the landing page', async (next) => {
    backend(() => Promise.resolve({ user: user('admin') }));
    renderForm(`next=${encodeURIComponent(next)}`);
    await submit();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/admin'));
    expect(router.replace).toHaveBeenCalledTimes(1);
  });

  it('sends a user who must change the password to /change-password first', async () => {
    backend(() => Promise.resolve({ user: user('user', true) }));
    renderForm('next=%2Fbookings');
    await submit();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/change-password'),
    );
  });

  it('shows one generic message for wrong credentials, keeps the email and clears the password', async () => {
    loginFails(ErrorCode.InvalidCredentials, 'Invalid email or password');
    renderForm();
    await submit();
    const alert = await screen.findByText('Invalid email or password.');
    expect(alert.closest('[role="alert"]')).not.toBeNull();
    expect(screen.getByLabelText('Email')).toHaveValue('sara@example.com');
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveFocus();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
      'Invalid email or password.',
    );
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('shows the lockout message with the minutes left (ACC-05)', async () => {
    loginFails(
      ErrorCode.AccountLocked,
      'Too many failed login attempts. Try again in 14 minutes.',
    );
    renderForm();
    await submit();
    expect(
      await screen.findByText(
        'Too many failed login attempts. Try again in 14 minutes.',
      ),
    ).toBeInTheDocument();
  });

  it('shows a separate message for a suspended account', async () => {
    loginFails(ErrorCode.AccountSuspended, 'Your account is suspended', 403);
    renderForm();
    await submit();
    expect(
      await screen.findByText('Your account is suspended.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Invalid email or password.')).toBeNull();
  });

  it('shows the message again after a second identical failure', async () => {
    loginFails(ErrorCode.InvalidCredentials, 'Invalid email or password');
    renderForm();
    const u = await submit();
    const first = await screen.findByRole('alert');
    await u.type(screen.getByLabelText('Password'), 'again');
    await u.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(screen.getByRole('alert')).not.toBe(first));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Invalid email or password.',
    );
  });

  it('disables submit while the request is pending', async () => {
    let fail: (e: unknown) => void = () => {};
    backend(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        }),
    );
    renderForm();
    await submit();
    const button = screen.getByRole('button', { name: 'Log in' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    fail(
      new ApiError({
        statusCode: 401,
        code: ErrorCode.InvalidCredentials,
        message: 'x',
      }),
    );
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.getByLabelText('Email')).toHaveValue('sara@example.com');
  });

  it('checks empty and malformed fields before calling the backend', async () => {
    renderForm();
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Enter your email address.',
    );
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
      'Enter your password.',
    );
    expect(screen.getByLabelText('Email')).toHaveFocus();
    await u.type(screen.getByLabelText('Email'), 'sara');
    await u.type(screen.getByLabelText('Password'), 'x');
    await u.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Enter a valid email address.',
    );
    expect(apiFetch).not.toHaveBeenCalledWith('/auth/login', expect.anything());
  });

  it('puts backend field errors under the field', async () => {
    backend(() =>
      Promise.reject(
        new ApiError({
          statusCode: 400,
          code: ErrorCode.ValidationFailed,
          message: 'Validation failed',
          details: [{ field: 'email', message: 'email must be an email' }],
        }),
      ),
    );
    renderForm();
    await submit();
    await waitFor(() =>
      expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
        'email must be an email',
      ),
    );
    expect(screen.getByLabelText('Email')).toHaveValue('sara@example.com');
  });

  it.each([
    ['action', 'Log in to continue.'],
    ['expired', 'Your session expired. Log in again.'],
  ])('shows the reason=%s banner', (reason, text) => {
    renderForm(`reason=${reason}`);
    expect(screen.getByRole('status')).toHaveTextContent(text);
  });

  it('shows no banner without a known reason', () => {
    renderForm('reason=hacked');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps a safe next in the create account link and links to forgot password', () => {
    renderForm('next=%2Fblog%2Fp1');
    expect(
      screen.getByRole('link', { name: 'Create account' }),
    ).toHaveAttribute('href', '/register?next=%2Fblog%2Fp1');
    expect(
      screen.getByRole('link', { name: 'Forgot password?' }),
    ).toHaveAttribute('href', '/forgot-password');
  });

  it('drops an unsafe next from the create account link', () => {
    renderForm('next=https%3A%2F%2Fevil.com');
    expect(
      screen.getByRole('link', { name: 'Create account' }),
    ).toHaveAttribute('href', '/register');
  });

  it('sends an already logged-in user to their landing page, ignoring next', async () => {
    vi.mocked(apiFetch).mockImplementation((path: string) =>
      path === '/auth/me'
        ? Promise.resolve(user('hotel_moderator'))
        : Promise.reject(new Error(`unexpected call to ${path}`)),
    );
    renderForm('next=%2Fbookings');
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/moderator/hotel'),
    );
    expect(apiFetch).toHaveBeenCalledWith('/auth/me');
  });

  it('sends a logged-in user who must change the password to /change-password', async () => {
    vi.mocked(apiFetch).mockResolvedValue(user('user', true));
    renderForm();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/change-password'),
    );
  });

  it.each([
    ['a guest (401)', notLoggedIn],
    ['an unreachable backend', ApiError.network(new Error('down'))],
  ])('keeps the form for %s', async (_, failure) => {
    vi.mocked(apiFetch).mockRejectedValue(failure);
    renderForm();
    await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/auth/me'));
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
  });

  it('keeps the button disabled after success while the page navigates away', async () => {
    renderForm();
    await submit();
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
  });
});
