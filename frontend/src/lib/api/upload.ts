import { needsRefresh, refreshSession } from './client';
import { ApiError, ErrorCode } from './errors';
import { assertPath } from './request';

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
    const onAbortSignal = () => xhr.abort();
    const done = () => signal?.removeEventListener('abort', onAbortSignal);

    xhr.open('POST', url);
    xhr.withCredentials = false; // same origin: cookies are sent anyway
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(event.loaded / event.total);
      }
    };
    xhr.onload = () => {
      done();
      resolve({ status: xhr.status, text: xhr.responseText });
    };
    xhr.onerror = () => {
      done();
      reject(ApiError.network(new Error('XMLHttpRequest failed')));
    };
    xhr.ontimeout = xhr.onerror;
    xhr.onabort = () => {
      done();
      reject(abortError());
    };
    signal?.addEventListener('abort', onAbortSignal, { once: true });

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
