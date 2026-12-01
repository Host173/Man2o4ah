import { ApiError } from './errors';

/** Options shared by serverFetch and apiFetch. Pass `json` or `body`, not both. */
export type FetchInit = {
  method?: string;
  json?: unknown;
  body?: BodyInit;
  headers?: HeadersInit;
  signal?: AbortSignal;
};

export const TIMEOUT_MS = 10_000;

export function assertPath(path: string): void {
  if (!path.startsWith('/'))
    throw new Error(`API path must start with "/": ${path}`);
}

/** Builds method, headers and body. A FormData body gets no content-type (the runtime sets the boundary). */
export function buildRequest(init: FetchInit = {}): RequestInit {
  if (init.json !== undefined && init.body !== undefined) {
    throw new Error('Pass either `json` or `body`, not both');
  }
  const headers = new Headers(init.headers);
  let body: BodyInit | undefined = init.body;
  if (init.json !== undefined) {
    body = JSON.stringify(init.json);
    headers.set('content-type', 'application/json');
  } else if (typeof FormData !== 'undefined' && body instanceof FormData) {
    headers.delete('content-type');
  }
  return {
    method: init.method ?? (body === undefined ? 'GET' : 'POST'),
    headers,
    body,
  };
}

/** Caller signal combined with the timeout. */
export function timeoutSignal(
  signal?: AbortSignal,
  ms = TIMEOUT_MS,
): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

/** fetch() that turns a thrown fetch (network failure, timeout, abort) into ApiError.network. */
export async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (e) {
    throw ApiError.network(e);
  }
}

/** Non-2xx → ApiError; 204 → undefined; otherwise the JSON body. */
export async function readResponse<T>(res: Response): Promise<T> {
  if (!res.ok) throw await ApiError.from(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
