'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { apiFetch } from '@/lib/api/client';
import { ErrorCode, isApiError } from '@/lib/api/errors';
import type { Me, Schemas } from '@/lib/api/types';
import {
  destinationAfterLogin,
  destinationForLoggedIn,
  loginErrorMessage,
  reasonMessage,
  registerHref,
  validateLogin,
  type LoginFieldErrors,
} from './login';
import styles from './login.module.css';

/**
 * Email and password form (FE-11, ACC-04, ACC-05, ACC-10). Runs in the browser so the
 * backend's Set-Cookie headers land on this origin (auth.md §7).
 */
export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next');
  const reason = reasonMessage(searchParams.get('reason'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  // Counts failed attempts so the same message is announced again on a repeat failure.
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const formErrorId = `${useId()}-form-error`;

  // Guests only. The page shell is static, so the logged-in check runs here.
  useEffect(() => {
    let cancelled = false;
    apiFetch<Me>('/auth/me')
      .then((me) => {
        if (!cancelled) router.replace(destinationForLoggedIn(me));
      })
      .catch(() => {
        // A guest (401) or the backend is unreachable: keep showing the form.
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  function showFieldErrors(errors: LoginFieldErrors) {
    setFieldErrors(errors);
    (errors.email ? emailRef : passwordRef).current?.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values: Schemas['LoginDto'] = { email: email.trim(), password };
    const errors = validateLogin(values);
    setFormError(null);
    if (errors.email || errors.password) {
      showFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const { user } = await apiFetch<Schemas['AuthUserResponseDto']>(
        '/auth/login',
        { method: 'POST', json: values },
      );
      // Stay pending: the page is navigating away.
      router.replace(destinationAfterLogin(user, next));
      router.refresh();
    } catch (error) {
      // Keep the email, clear only the password (GEN-16).
      setPassword('');
      setPending(false);
      setAttempt((n) => n + 1);
      if (isApiError(error, ErrorCode.ValidationFailed)) {
        const fields = error.fieldErrors();
        if (fields.email || fields.password) {
          showFieldErrors({ email: fields.email, password: fields.password });
          return;
        }
      }
      setFormError(loginErrorMessage(error));
      passwordRef.current?.focus();
    }
  }

  return (
    <>
      {reason && (
        <p role="status" className={`${styles.notice} type-body-sm`}>
          <span className={styles.noticeIcon}>
            <Icon icon={Info} size={20} />
          </span>
          <span>{reason}</span>
        </p>
      )}
      <form noValidate onSubmit={onSubmit} className={styles.form}>
        {formError && (
          <ErrorBanner key={attempt} id={formErrorId} message={formError} />
        )}
        <TextField
          ref={emailRef}
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          aria-describedby={formError ? formErrorId : undefined}
        />
        <div className={styles.forgot}>
          {/* No prefetch until the forgot password page (FE-53) exists. */}
          <TextLink href="/forgot-password" prefetch={false}>
            Forgot password?
          </TextLink>
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          loading={pending}
        >
          Log in
        </Button>
      </form>
      <p className={`${styles.switch} type-body-sm`}>
        New to Voyara?{' '}
        {/* No prefetch until the create account page (FE-12) exists. */}
        <TextLink href={registerHref(next)} prefetch={false}>
          Create account
        </TextLink>
      </p>
    </>
  );
}
