import { ApiError, ErrorCode } from './errors';
import {
  assertPath,
  buildRequest,
  readResponse,
  send,
  timeoutSignal,
  type FetchInit,
} from './request';

// Missing and expired access cookies share one refresh. Cleared on success or failure.
let refreshing: Promise<void> | null = null;

function refreshOnce(): Promise<void> {
  if (!refreshing) {
    refreshing = send('/api/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
      signal: timeoutSignal(),
    })
      .then(async (res) => {
        if (res.status === 401) {
          throw new ApiError({
            statusCode: 401,
            code: ErrorCode.SessionExpired,
            message: 'Your session has expired',
            path: '/api/auth/refresh',
          });
        }
        if (!res.ok) throw await ApiError.from(res);
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export async function needsRefresh(res: Response): Promise<boolean> {
  if (res.status !== 401) return false;
  const body: unknown = await res
    .clone()
    .json()
    .catch(() => null);
  return (
    typeof body === 'object' &&
    body !== null &&
    ((body as { code?: unknown }).code === ErrorCode.TokenExpired ||
      (body as { code?: unknown }).code === ErrorCode.NotAuthenticated)
  );
}

// Uploads (upload.ts) use the same single-flight refresh and the same 401 rule as apiFetch.
export { refreshOnce as refreshSession };

function canRetry(init: FetchInit): boolean {
  return !(
    typeof ReadableStream !== 'undefined' && init.body instanceof ReadableStream
  );
}

/**
 * Browser calls to the backend, same origin through the /api rewrite.
 * On 401 TOKEN_EXPIRED or NOT_AUTHENTICATED: one shared refresh, then one retry.
 * Only refresh 401 means SESSION_EXPIRED; server/network failures stay retryable ApiErrors.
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
  if (canRetry(init) && (await needsRefresh(res))) {
    await refreshOnce();
    res = await attempt();
  }
  return readResponse<T>(res);
}
