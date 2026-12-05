import type { Page } from '@playwright/test';
import type { ExpectedError } from './expected-error';

export type HttpMethod =
  'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

/**
 * A network failure a test expects, such as a wrong password answered with 401.
 * `url` is a path on the app (e.g. '/api/auth/login') or an anchored RegExp matching the
 * failing request's pathname; origin must be APP_ORIGIN and `status` must match too.
 * Optional `method` restricts matching to the HTTP request method recorded from failed
 * responses; optional `required` fails teardown if no matching failure occurred.
 */
export type ExpectedNetworkError = {
  url: string | RegExp;
  status: number;
  method?: HttpMethod;
  required?: boolean;
};

export const APP_ORIGIN = 'http://localhost:3000';

// Chromium's console entry for a response with a 4xx/5xx status.
const FAILED_RESOURCE =
  /^Failed to load resource: the server responded with a status of (\d{3})\b/;

function hasTopLevelAlternation(source: string): boolean {
  let escaped = false;
  let inCharClass = false;
  let depth = 0;
  for (const ch of source) {
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (inCharClass) {
      if (ch === ']') inCharClass = false;
      continue;
    }
    if (ch === '[') {
      inCharClass = true;
    } else if (ch === '(') {
      depth += 1;
    } else if (ch === ')' && depth > 0) {
      depth -= 1;
    } else if (ch === '|' && depth === 0) {
      return true;
    }
  }
  return false;
}

function endsWithUnescapedDollar(source: string): boolean {
  if (!source.endsWith('$')) return false;
  let backslashes = 0;
  for (let i = source.length - 2; i >= 0 && source[i] === '\\'; i -= 1) {
    backslashes += 1;
  }
  return backslashes % 2 === 0;
}

export function isAnchoredPathPattern(pattern: RegExp): boolean {
  if (pattern.multiline) return false;
  if (
    !pattern.source.startsWith('^') ||
    !endsWithUnescapedDollar(pattern.source)
  ) {
    return false;
  }
  return !hasTopLevelAlternation(pattern.source);
}

export function validateExpectedNetworkErrors(
  expected: readonly ExpectedNetworkError[],
): void {
  for (const entry of expected) {
    if (entry.url instanceof RegExp && !isAnchoredPathPattern(entry.url)) {
      throw new Error(
        `ExpectedNetworkError RegExp ${String(entry.url)} must be anchored at both ends (^...$) without multiline or top-level alternation`,
      );
    }
  }
}

export function formatExpectedNetworkError(
  entry: ExpectedNetworkError,
): string {
  const urlLabel = entry.url instanceof RegExp ? String(entry.url) : entry.url;
  return `${entry.method ? `${entry.method} ` : ''}${urlLabel} (${entry.status})`;
}

function normalizeAbsoluteUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

function matchesExpectedEntry(
  rule: ExpectedNetworkError,
  failed: URL,
  status: number,
  method?: string,
): boolean {
  if (rule.status !== status) return false;
  if (rule.method !== undefined) {
    if (
      method === undefined ||
      rule.method.toUpperCase() !== method.toUpperCase()
    ) {
      return false;
    }
  }
  if (rule.url instanceof RegExp) {
    if (failed.origin !== APP_ORIGIN) return false;
    rule.url.lastIndex = 0;
    return rule.url.test(failed.pathname);
  }
  const allowed = new URL(rule.url, APP_ORIGIN);
  return (
    failed.origin === allowed.origin && failed.pathname === allowed.pathname
  );
}

export function findMatchingExpectedNetworkErrors(
  entry: { text: string; url: string; method?: string },
  expected: readonly ExpectedNetworkError[],
): ExpectedNetworkError[] {
  const match = FAILED_RESOURCE.exec(entry.text);
  if (!match) return [];
  let failed: URL;
  try {
    failed = new URL(entry.url);
  } catch {
    return [];
  }
  const status = Number(match[1]);
  return expected.filter((rule) =>
    matchesExpectedEntry(rule, failed, status, entry.method),
  );
}

/**
 * True only for Chromium's "Failed to load resource" entry whose request URL, status,
 * and optional HTTP method match one of `expected`. Every other console error is not expected.
 */
export function isExpectedNetworkError(
  entry: { text: string; url: string; method?: string },
  expected: readonly ExpectedNetworkError[],
): boolean {
  validateExpectedNetworkErrors(expected);
  return findMatchingExpectedNetworkErrors(entry, expected).length > 0;
}

type RecordedFailure = {
  url: string;
  status: number;
  method: string;
};

export type ConsoleCollector = {
  errors: string[];
  missingRequired: () => ExpectedNetworkError[];
};

/**
 * Collects page errors and console errors on `page`, leaving out only the network
 * failures listed in `expected` (none by default) and the explicitly armed FE-51 error,
 * and tracks whether `required: true` expectations occurred.
 */
export function createConsoleCollector(
  page: Page,
  expected: readonly ExpectedNetworkError[] = [],
  expectedError?: ExpectedError,
): ConsoleCollector {
  validateExpectedNetworkErrors(expected);
  const errors: string[] = [];
  const recordedFailures: RecordedFailure[] = [];
  const observed = new Set<ExpectedNetworkError>();

  page.on('response', (response) => {
    const status = response.status();
    if (status < 400) return;
    const url = normalizeAbsoluteUrl(response.url());
    if (url === null) return;
    recordedFailures.push({
      url,
      status,
      method: response.request().method().toUpperCase(),
    });
  });

  page.on('pageerror', (error) => {
    if (!expectedError?.consume(error.message, page.url())) {
      errors.push(error.message);
    }
  });

  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    if (expectedError?.consume(message.text(), page.url())) return;
    const text = message.text();
    const url = message.location().url;
    const parsed = FAILED_RESOURCE.exec(text);
    let method: string | undefined;
    if (parsed) {
      const normalized = normalizeAbsoluteUrl(url);
      const status = Number(parsed[1]);
      if (normalized !== null) {
        const idx = recordedFailures.findIndex(
          (item) => item.url === normalized && item.status === status,
        );
        if (idx !== -1) {
          method = recordedFailures[idx].method;
          recordedFailures.splice(idx, 1);
        }
      }
    }
    const matches = findMatchingExpectedNetworkErrors(
      { text, url, method },
      expected,
    );
    if (matches.length > 0) {
      for (const rule of matches) {
        observed.add(rule);
      }
      return;
    }
    errors.push(text);
  });

  return {
    errors,
    missingRequired: () =>
      expected.filter((rule) => rule.required === true && !observed.has(rule)),
  };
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
  return createConsoleCollector(page, expected, expectedError).errors;
}
