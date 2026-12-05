import type { Page } from '@playwright/test';
import type { ExpectedError } from './expected-error';

/**
 * A network failure a test expects, such as a wrong password answered with 401.
 * `url` is a path on the app (e.g. '/api/auth/login'); it must match the failed request's
 * origin and path exactly (the query is ignored). `status` must match too.
 */
export type ExpectedNetworkError = { url: string; status: number };

export const APP_ORIGIN = 'http://localhost:3000';

// Chromium's console entry for a response with a 4xx/5xx status.
const FAILED_RESOURCE =
  /^Failed to load resource: the server responded with a status of (\d{3})\b/;

/**
 * True only for Chromium's "Failed to load resource" entry whose request URL and status
 * match one of `expected`. Every other console error is not expected.
 */
export function isExpectedNetworkError(
  entry: { text: string; url: string },
  expected: readonly ExpectedNetworkError[],
): boolean {
  const match = FAILED_RESOURCE.exec(entry.text);
  if (!match) return false;
  let failed: URL;
  try {
    failed = new URL(entry.url);
  } catch {
    return false;
  }
  const status = Number(match[1]);
  return expected.some((e) => {
    const allowed = new URL(e.url, APP_ORIGIN);
    return (
      e.status === status &&
      failed.origin === allowed.origin &&
      failed.pathname === allowed.pathname
    );
  });
}

/**
 * Collects page errors and console errors on `page`, leaving out only the network
 * failures listed in `expected` (none by default) and the explicitly armed FE-51 error.
 * Read the returned array at the end.
 */
export function collectConsoleErrors(
  page: Page,
  expected: readonly ExpectedNetworkError[] = [],
  expectedError?: ExpectedError,
): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    if (!expectedError?.consume(error.message, page.url()))
      errors.push(error.message);
  });
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    if (expectedError?.consume(message.text(), page.url())) return;
    const entry = { text: message.text(), url: message.location().url };
    if (isExpectedNetworkError(entry, expected)) return;
    errors.push(message.text());
  });
  return errors;
}
