// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ApiError, isApiError } from './errors';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('ApiError', () => {
  it('copies the fields of our error JSON and defaults details to []', async () => {
    const e = await ApiError.from(
      json(409, {
        statusCode: 409,
        code: 'SEATS_UNAVAILABLE',
        message: 'No seats',
        path: '/api/x',
        timestamp: 't',
      }),
    );
    expect(e).toBeInstanceOf(ApiError);
    expect(e.name).toBe('ApiError');
    expect(e.statusCode).toBe(409);
    expect(e.code).toBe('SEATS_UNAVAILABLE');
    expect(e.message).toBe('No seats');
    expect(e.path).toBe('/api/x');
    expect(e.details).toEqual([]);
  });

  it('keeps validation details', async () => {
    const details = [{ field: 'email', message: 'invalid' }];
    const e = await ApiError.from(
      json(400, { code: 'VALIDATION_FAILED', message: 'Bad', details }),
    );
    expect(e.details).toEqual(details);
  });

  it('turns an HTML 502 into UNKNOWN_ERROR with status 502', async () => {
    const e = await ApiError.from(
      new Response('<html>Bad gateway</html>', { status: 502 }),
    );
    expect(e.statusCode).toBe(502);
    expect(e.code).toBe('UNKNOWN_ERROR');
    expect(e.message).toBe('Unexpected response (502)');
  });

  it('does not throw on invalid JSON', async () => {
    const res = new Response('{"code":', {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
    await expect(ApiError.from(res)).resolves.toMatchObject({
      code: 'UNKNOWN_ERROR',
      statusCode: 500,
    });
  });

  it('treats JSON without string code and message as unknown', async () => {
    const e = await ApiError.from(json(500, { code: 5, message: 'x' }));
    expect(e.code).toBe('UNKNOWN_ERROR');
  });

  it('network() is status 0 NETWORK_ERROR', () => {
    const cause = new TypeError('fetch failed');
    const e = ApiError.network(cause);
    expect(e.statusCode).toBe(0);
    expect(e.code).toBe('NETWORK_ERROR');
    expect(e.message).toBe('Could not reach the server');
    expect(e.cause).toBe(cause);
  });

  it('fieldErrors() keeps the first message per field', async () => {
    const e = await ApiError.from(
      json(400, {
        code: 'VALIDATION_FAILED',
        message: 'Bad',
        details: [
          { field: 'email', message: 'first' },
          { field: 'email', message: 'second' },
          { field: 'name', message: 'required' },
        ],
      }),
    );
    expect(e.fieldErrors()).toEqual({ email: 'first', name: 'required' });
  });

  it('isApiError matches with and without a code', () => {
    const e = ApiError.network(null);
    expect(isApiError(e)).toBe(true);
    expect(isApiError(e, 'NETWORK_ERROR')).toBe(true);
    expect(isApiError(e, 'NOT_FOUND')).toBe(false);
    expect(isApiError(new Error('x'))).toBe(false);
    expect(isApiError(null)).toBe(false);
  });
});
