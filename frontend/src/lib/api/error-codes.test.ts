// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ErrorCode } from './errors';

const BACKEND_CODES = fileURLToPath(
  new URL(
    '../../../../backend/src/common/errors/error-codes.ts',
    import.meta.url,
  ),
);

describe('error codes', () => {
  it('equal the backend list plus NETWORK_ERROR and UNKNOWN_ERROR', () => {
    const source = readFileSync(BACKEND_CODES, 'utf8');
    const backend = [...source.matchAll(/'([A-Z][A-Z0-9_]*)'/g)].map(
      (m) => m[1],
    );
    expect(backend.length).toBeGreaterThan(20);
    const expected = [
      ...new Set([...backend, 'NETWORK_ERROR', 'UNKNOWN_ERROR']),
    ].sort();
    const frontend = [...new Set(Object.values(ErrorCode))].sort();
    expect(frontend).toEqual(expected);
  });
});
