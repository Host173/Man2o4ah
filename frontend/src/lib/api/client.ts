import { ApiError, ErrorCode } from './errors';
import {
  assertPath,
  buildRequest,
  readResponse,
  send,
  timeoutSignal,
  type FetchInit,
} from './request';

// The one refresh in flight, shared by every caller that got TOKEN_EXPIRED. Cleared when it settles.
let refreshing: Promise<boolean> | null = null;

function refreshOnce(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
      signal: timeoutSignal(),
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function isTokenExpired(res: Response): Promise<boolean> {
  if (res.status !== 401) return false;
  const body: unknown = await res
    .clone()
    .json()
    .catch(() => null);
  return (
    typeof body === 'object' &&
    body !== null &&
    (body as { code?: unknown }).code === ErrorCode.TokenExpired
  );
}

function canRetry(init: FetchInit): boolean {
  return !(
    typeof ReadableStream !== 'undefined' && init.body instanceof ReadableStream
  );
}

/**
 * Browser calls to the backend, same origin through the /api rewrite.
 * On 401 TOKEN_EXPIRED: one shared refresh, then one retry. A failed refresh → ApiError SESSION_EXPIRED.
 * No redirects here (FE-66 handles SESSION_EXPIRED).
 */
export async function apiFetch<T>(
  path: string,
  init: FetchInit = {},
): Promise<T> {
  assertPath(path);
  const url = `/api${path}`;
  // Rebuilt for each attempt so a FormData or string body can be sent again.
  const attempt = () =>
    send(url, {
      ...buildRequest(init),
      credentials: 'same-origin',
      signal: timeoutSignal(init.signal),
    });

  let res = await attempt();
  if (canRetry(init) && (await isTokenExpired(res))) {
    if (!(await refreshOnce())) {
      throw new ApiError({
        statusCode: 401,
        code: ErrorCode.SessionExpired,
        message: 'Your session has expired',
        path: url,
      });
    }
    res = await attempt();
  }
  return readResponse<T>(res);
}
