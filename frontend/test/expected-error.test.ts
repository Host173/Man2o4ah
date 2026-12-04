import { describe, expect, it } from 'vitest';
import { ExpectedError } from '../e2e/support/expected-error';

const message =
  'Error: FE-51 intentional boundary test failure\n    at ErrorDemo';
const testUrl = 'http://localhost:3000/dev/error?keep=criteria';

describe('FE-51 intentional-error guard', () => {
  it('rejects all errors by default, consumes one armed error and checks it was seen', () => {
    const expected = new ExpectedError();
    expect(expected.consume(message, testUrl)).toBe(false);
    expected.expectNext();
    expect(expected.pending).toBe(1);
    expect(expected.consume(message, testUrl)).toBe(true);
    expect(expected.pending).toBe(0);
    expect(expected.consume(message, testUrl)).toBe(false);
  });

  it('never ignores unrelated errors, other pages or a message merely containing the marker', () => {
    const expected = new ExpectedError();
    expected.expectNext();
    expect(expected.consume('Error: Unexpected render failure', testUrl)).toBe(
      false,
    );
    expect(expected.consume(message, 'http://localhost:3000/account')).toBe(
      false,
    );
    expect(expected.consume(`Other problem ${message}`, testUrl)).toBe(false);
    expect(expected.pending).toBe(1);
    expect(() => expected.expectNext()).toThrow('not observed');
  });
});
