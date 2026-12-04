import { needsRefresh, refreshSession } from './client';
import { ApiError, ErrorCode } from './errors';
import { assertPath, TIMEOUT_MS } from './request';

export type UploadOptions = {
  /** The multipart field name; the backend reads `file`. */
  field?: string;
  /** Called with 0..1 while the file is sent, and with 1 when the upload succeeded. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
};

type Attempt = { status: number; text: string };

function abortError(): DOMException {
  return new DOMException('The upload was aborted', 'AbortError');
}

/** One XMLHttpRequest. Resolves with any HTTP answer; rejects on network failure or abort. */
function sendOnce(
  url: string,
  file: File,
  field: string,
  onProgress: ((fraction: number) => void) | undefined,
  signal: AbortSignal | undefined,
): Promise<Attempt> {
  return new Promise<Attempt>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const xhr = new XMLHttpRequest();
    // A stalled request must end (api-contract §5: 10 s). The deadline is for silence, not for the
    // whole upload: every progress event restarts it, so a slow but moving 5 MB upload is not cut off.
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timedOut = true;
        xhr.abort();
      }, TIMEOUT_MS);
    };
    const onAbortSignal = () => xhr.abort();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbortSignal);
    };

    xhr.open('POST', url);
    xhr.withCredentials = false; // same origin: cookies are sent anyway
    xhr.upload.onprogress = (event) => {
      arm();
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(event.loaded / event.total);
      }
    };
    xhr.upload.onload = arm; // body sent: now wait for the answer
    xhr.onload = () => {
      done();
      resolve({ status: xhr.status, text: xhr.responseText });
    };
    xhr.onerror = () => {
      done();
      reject(ApiError.network(new Error('XMLHttpRequest failed')));
    };
    xhr.onabort = () => {
      done();
      reject(
        timedOut
          ? ApiError.network(new Error('The upload timed out'))
          : abortError(),
      );
    };
    signal?.addEventListener('abort', onAbortSignal, { once: true });
    arm();

    const body = new FormData();
    body.append(field, file); // no content-type: the browser sets the boundary
    xhr.send(body);
  });
}

/** The same Response shape apiFetch sees, so ApiError.from and needsRefresh work unchanged. */
function asResponse({ status, text }: Attempt): Response {
  return new Response(text === '' ? null : text, { status });
}

/**
 * Browser-only multipart upload of one file to `/api{path}` (never the backend URL), with progress.
 * Same contract as apiFetch: non-2xx → ApiError; a 401 that apiFetch would refresh (TOKEN_EXPIRED or
 * NOT_AUTHENTICATED) → one shared refresh, then one retry of the same file. Abort rejects with an
 * `AbortError` DOMException.
 */
export async function uploadFile<T>(
  path: string,
  file: File,
  opts: UploadOptions = {},
): Promise<T> {
  assertPath(path);
  const { field = 'file', onProgress, signal } = opts;
  const url = `/api${path}`;
  const attempt = () => sendOnce(url, file, field, onProgress, signal);

  let result = await attempt();
  if (result.status === 401 && (await needsRefresh(asResponse(result)))) {
    await refreshSession();
    result = await attempt();
  }

  if (result.status < 200 || result.status >= 300) {
    throw await ApiError.from(asResponse(result));
  }
  onProgress?.(1);
  if (result.status === 204) return undefined as T;
  try {
    return JSON.parse(result.text) as T;
  } catch (cause) {
    throw new ApiError({
      statusCode: result.status,
      code: ErrorCode.UnknownError,
      message: `Unexpected response (${result.status})`,
      cause,
    });
  }
}
