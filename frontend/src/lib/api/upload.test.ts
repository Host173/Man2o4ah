// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { TIMEOUT_MS } from './request';
import { uploadFile } from './upload';

type Reply =
  { status: number; body?: unknown } | { network: true } | { hang: true };

class FakeXhr {
  static instances: FakeXhr[] = [];
  static replies: Reply[] = [];

  method = '';
  url = '';
  body: FormData | null = null;
  withCredentials = false;
  status = 0;
  responseText = '';
  aborted = false;
  upload: { onprogress: ((e: ProgressEvent) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

  constructor() {
    FakeXhr.instances.push(this);
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  send(body: FormData) {
    this.body = body;
    const reply = FakeXhr.replies.shift();
    if (!reply || 'hang' in reply) return;
    queueMicrotask(() => {
      if ('network' in reply) return void this.onerror?.();
      this.status = reply.status;
      this.responseText =
        reply.body === undefined ? '' : JSON.stringify(reply.body);
      this.onload?.();
    });
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
  progress(loaded: number, total: number, lengthComputable = true) {
    this.upload.onprogress?.({
      loaded,
      total,
      lengthComputable,
    } as ProgressEvent);
  }
}

const refreshMock = vi.hoisted(() => vi.fn<() => Promise<void>>());
vi.mock('./client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./client')>()),
  refreshSession: refreshMock,
}));

const png = () => new File([new Uint8Array(4)], 'a.png', { type: 'image/png' });
const err = (statusCode: number, code: string, extra = {}) => ({
  status: statusCode,
  body: { statusCode, code, message: code, ...extra },
});

beforeEach(() => {
  FakeXhr.instances = [];
  FakeXhr.replies = [];
  refreshMock.mockReset();
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('uploadFile', () => {
  it('posts the file in the field `file` to /api{path}, same origin', async () => {
    FakeXhr.replies.push({ status: 201, body: { _id: 'p1' } });
    await expect(uploadFile('/posts/p1/images', png())).resolves.toEqual({
      _id: 'p1',
    });
    const [xhr] = FakeXhr.instances;
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('/api/posts/p1/images');
    const file = xhr.body?.get('file');
    expect(file).toBeInstanceOf(File);
    expect((file as File).name).toBe('a.png');
  });

  it('uses a custom field name', async () => {
    FakeXhr.replies.push({ status: 201, body: {} });
    await uploadFile('/x', png(), { field: 'logo' });
    expect(FakeXhr.instances[0].body?.has('logo')).toBe(true);
    expect(FakeXhr.instances[0].body?.has('file')).toBe(false);
  });

  it('rejects a path without a leading slash', async () => {
    await expect(uploadFile('x', png())).rejects.toThrow('must start with "/"');
  });

  it('reports progress fractions, then 1 on completion', async () => {
    FakeXhr.replies.push({ hang: true });
    const onProgress = vi.fn();
    const pending = uploadFile('/x', png(), { onProgress });
    const [xhr] = FakeXhr.instances;
    xhr.progress(1, 4);
    xhr.progress(2, 4, false); // not computable: ignored
    xhr.progress(2, 4);
    expect(onProgress.mock.calls).toEqual([[0.25], [0.5]]);
    xhr.status = 200;
    xhr.responseText = '{}';
    xhr.onload?.();
    await pending;
    expect(onProgress).toHaveBeenLastCalledWith(1);
  });

  it('returns undefined for 204', async () => {
    FakeXhr.replies.push({ status: 204 });
    await expect(uploadFile('/x', png())).resolves.toBeUndefined();
  });

  it('turns 400 VALIDATION_FAILED into an ApiError with details', async () => {
    FakeXhr.replies.push(
      err(400, 'VALIDATION_FAILED', {
        details: [
          { field: 'file', message: 'only JPG or PNG images are allowed' },
        ],
      }),
    );
    const e = await uploadFile('/x', png()).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ statusCode: 400, code: 'VALIDATION_FAILED' });
    expect((e as ApiError).fieldErrors()).toEqual({
      file: 'only JPG or PNG images are allowed',
    });
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('turns a non-JSON error into UNKNOWN_ERROR', async () => {
    FakeXhr.replies.push({ status: 502 });
    await expect(uploadFile('/x', png())).rejects.toMatchObject({
      statusCode: 502,
      code: 'UNKNOWN_ERROR',
    });
  });

  it.each(['TOKEN_EXPIRED', 'NOT_AUTHENTICATED'])(
    '%s → one refresh → one retry with the same file → success',
    async (code) => {
      FakeXhr.replies.push(err(401, code), { status: 201, body: { ok: 1 } });
      refreshMock.mockResolvedValue();
      const file = png();
      await expect(uploadFile('/x', file)).resolves.toEqual({ ok: 1 });
      expect(refreshMock).toHaveBeenCalledTimes(1);
      expect(FakeXhr.instances).toHaveLength(2);
      expect(FakeXhr.instances[1].body?.get('file')).toBe(
        FakeXhr.instances[0].body?.get('file'),
      );
    },
  );

  it('retries only once when the second answer is 401 again', async () => {
    FakeXhr.replies.push(err(401, 'TOKEN_EXPIRED'), err(401, 'TOKEN_EXPIRED'));
    refreshMock.mockResolvedValue();
    await expect(uploadFile('/x', png())).rejects.toMatchObject({
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(FakeXhr.instances).toHaveLength(2);
  });

  it('a failed refresh rethrows its ApiError and does not retry', async () => {
    FakeXhr.replies.push(err(401, 'TOKEN_EXPIRED'));
    refreshMock.mockRejectedValue(
      new ApiError({
        statusCode: 401,
        code: 'SESSION_EXPIRED',
        message: 'Your session has expired',
      }),
    );
    await expect(uploadFile('/x', png())).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    expect(FakeXhr.instances).toHaveLength(1);
  });

  it.each(['INVALID_CREDENTIALS', 'SESSION_EXPIRED'])(
    'does not refresh for %s',
    async (code) => {
      FakeXhr.replies.push(err(401, code));
      await expect(uploadFile('/x', png())).rejects.toMatchObject({ code });
      expect(refreshMock).not.toHaveBeenCalled();
    },
  );

  it('turns a network error into NETWORK_ERROR', async () => {
    FakeXhr.replies.push({ network: true });
    await expect(uploadFile('/x', png())).rejects.toMatchObject({
      statusCode: 0,
      code: 'NETWORK_ERROR',
    });
  });

  it('aborts through the signal: AbortError and xhr.abort()', async () => {
    FakeXhr.replies.push({ hang: true });
    const controller = new AbortController();
    const pending = uploadFile('/x', png(), { signal: controller.signal });
    const assertion = expect(pending).rejects.toMatchObject({
      name: 'AbortError',
    });
    controller.abort();
    await assertion;
    expect(FakeXhr.instances[0].aborted).toBe(true);
  });

  it('rejects at once when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      uploadFile('/x', png(), { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(FakeXhr.instances).toHaveLength(0);
  });
  it('times out a request that never answers: NETWORK_ERROR and xhr.abort()', async () => {
    vi.useFakeTimers();
    FakeXhr.replies.push({ hang: true });
    const pending = uploadFile('/x', png());
    const assertion = expect(pending).rejects.toMatchObject({
      statusCode: 0,
      code: 'NETWORK_ERROR',
    });
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS + 1);
    await assertion;
    expect(FakeXhr.instances[0].aborted).toBe(true);
  });

  it('keeps waiting while bytes are still being sent, then times out when they stop', async () => {
    vi.useFakeTimers();
    FakeXhr.replies.push({ hang: true });
    const pending = uploadFile('/x', png());
    const outcome = vi.fn();
    pending.then(outcome, outcome);
    const [xhr] = FakeXhr.instances;

    await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1_000);
    xhr.progress(1, 4); // progress restarts the deadline
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1_000);
    expect(outcome).not.toHaveBeenCalled();
    expect(xhr.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(2_000);
    expect(outcome).toHaveBeenCalledTimes(1);
    expect(xhr.aborted).toBe(true);
  });

  it('does not report a timeout after a normal answer', async () => {
    vi.useFakeTimers();
    FakeXhr.replies.push({ status: 201, body: { ok: 1 } });
    await expect(uploadFile('/x', png())).resolves.toEqual({ ok: 1 });
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS * 2);
    expect(FakeXhr.instances[0].aborted).toBe(false);
  });
});
