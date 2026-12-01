// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { withQuery } from './query';

describe('withQuery', () => {
  it('returns the path unchanged without params', () => {
    expect(withQuery('/flights')).toBe('/flights');
    expect(withQuery('/flights', {})).toBe('/flights');
  });

  it('skips undefined, null and empty values', () => {
    expect(
      withQuery('/flights', {
        a: undefined,
        b: null,
        c: '',
        page: 2,
        ok: false,
      }),
    ).toBe('/flights?page=2&ok=false');
  });

  it('repeats keys for arrays', () => {
    expect(withQuery('/hotels', { amenity: ['wifi', 'pool'], n: [1] })).toBe(
      '/hotels?amenity=wifi&amenity=pool&n=1',
    );
  });

  it('appends to a path that already has a query', () => {
    expect(withQuery('/flights?from=CAI', { to: 'DXB' })).toBe(
      '/flights?from=CAI&to=DXB',
    );
    expect(withQuery('/flights?', { to: 'DXB' })).toBe('/flights?to=DXB');
  });

  it('encodes special characters', () => {
    expect(withQuery('/blog', { q: 'a&b=c d/é' })).toBe(
      '/blog?q=a%26b%3Dc+d%2F%C3%A9',
    );
  });
});
