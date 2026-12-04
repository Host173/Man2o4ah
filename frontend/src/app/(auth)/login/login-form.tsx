'use client';

import { useEffect, useId, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { apiFetch } from '@/lib/api/client';
import { ErrorCode, isApiError } from '@/lib/api/errors';
import type { Me, Schemas } from '@/lib/api/types';
import { loginSchema, type LoginValues } from '@/lib/validation/auth';
import {
  destinationAfterLogin,
  destinationForLoggedIn,
  loginErrorMessage,
  reasonMessage,
  registerHref,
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

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const [formError, setFormError] = useState<string | null>(null);
  // Counts failed attempts so the same message is announced again on a repeat failure.
  const [attempt, setAttempt] = useState(0);
  // After a successful login the page navigates away: keep the button disabled until it does.
  const [leaving, setLeaving] = useState(false);
  const formErrorId = `${useId()}-form-error`;

  // Guests only. The page shell is static and proxy.ts makes no role decisions (frontend.md §5),
  // so the logged-in check runs here with the shared API client. For a guest, GET /api/auth/me
  // and the client's refresh retry both answer 401, which is expected.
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

  async function onValid(values: LoginValues) {
    setFormError(null);
    try {
      const { user } = await apiFetch<Schemas['AuthUserResponseDto']>(
        '/auth/login',
        { method: 'POST', json: values satisfies Schemas['LoginDto'] },
      );
      setLeaving(true);
      router.replace(destinationAfterLogin(user, next));
      router.refresh();
    } catch (error) {
      // Keep the email, clear only the password (GEN-16).
      setValue('password', '');
      setAttempt((n) => n + 1);
      if (isApiError(error, ErrorCode.ValidationFailed)) {
        const fields = error.fieldErrors();
        if (fields.email || fields.password) {
          if (fields.password)
            setError('password', { message: fields.password });
          if (fields.email) setError('email', { message: fields.email });
          setFocus(fields.email ? 'email' : 'password');
          return;
        }
      }
      setFormError(loginErrorMessage(error));
      setFocus('password');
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
      <form noValidate onSubmit={handleSubmit(onValid)} className={styles.form}>
        {formError && (
          <ErrorBanner key={attempt} id={formErrorId} message={formError} />
        )}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password?.message}
          aria-describedby={formError ? formErrorId : undefined}
          {...register('password')}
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
          loading={isSubmitting || leaving}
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
