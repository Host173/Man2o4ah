// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isPublicPath, landingFor, loginUrl, ROLES, safeNext } from './routes';

describe('landingFor', () => {
  it.each([
    ['user', '/'],
    ['admin', '/admin'],
    ['airline_moderator', '/moderator/airline'],
    ['hotel_moderator', '/moderator/hotel'],
  ] as const)('%s → %s', (role, path) => {
    expect(landingFor(role)).toBe(path);
  });
});

describe('ROLES', () => {
  it("matches the API's role enum", () => {
    const spec = JSON.parse(
      readFileSync(
        fileURLToPath(
          new URL('../../../docs/api/openapi.json', import.meta.url),
        ),
        'utf8',
      ),
    );
    expect([...ROLES].sort()).toEqual(
      [...spec.components.schemas.MeDto.properties.role.enum].sort(),
    );
  });
});

describe('safeNext', () => {
  it.each(['/', '/bookings?tab=past', '/blog/abc#c', '/flights/abc'])(
    'accepts %s',
    (v) => {
      expect(safeNext(v)).toBe(v);
    },
  );

  it.each([
    null,
    undefined,
    '',
    'bookings',
    '//evil.com',
    // Same host as the placeholder base: only the leading-// rule rejects it.
    '//x/evil',
    // Normalise to //evil.com.
    '/..//evil.com',
    '/.//evil.com',
    '/%2e%2e//evil.com',
    '/\\evil.com',
    '/\tevil',
    '/a\nb',
    'https://evil.com',
    'javascript:alert(1)',
    '/login?next=/x',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password?token=x',
  ])('rejects %j', (v) => {
    expect(safeNext(v)).toBeNull();
  });
});

describe('loginUrl', () => {
  it('encodes next and adds reason', () => {
    expect(loginUrl('/bookings?tab=past')).toBe(
      '/login?next=%2Fbookings%3Ftab%3Dpast',
    );
    expect(loginUrl('/bookings', 'expired')).toBe(
      '/login?next=%2Fbookings&reason=expired',
    );
    expect(loginUrl('/blog/a b', 'action')).toBe(
      '/login?next=%2Fblog%2Fa%20b&reason=action',
    );
  });

  it('omits empty or unsafe parts', () => {
    expect(loginUrl()).toBe('/login');
    expect(loginUrl(null, 'expired')).toBe('/login?reason=expired');
    expect(loginUrl('//evil.com')).toBe('/login');
    expect(loginUrl('/login?next=/x')).toBe('/login');
  });
});

describe('isPublicPath', () => {
  it.each([
    '/',
    '/flights',
    '/flights/abc',
    '/flights/',
    '/hotels',
    '/hotels/abc',
    '/explore',
    '/explore/abc',
    '/blog',
    '/blog/abc',
    '/authors/abc',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/legal',
    '/dev/components',
  ])('public: %s', (p) => {
    expect(isPublicPath(p)).toBe(true);
  });

  it.each([
    '/bookings',
    '/bookings/flights/abc',
    '/book/flight',
    '/book/flight/abc/pay',
    '/account',
    '/notifications',
    '/itineraries',
    '/itineraries/abc',
    '/blog/new',
    '/blog/mine',
    '/blog/new/',
    '/blog/abc/edit',
    '/change-password',
    '/no-access',
    '/admin',
    '/admin/accounts',
    '/moderator/airline',
    '/moderator/airline/flights/new',
    '/moderator/hotel/rooms/abc',
    '/flights/abc/extra',
    '/authors',
    '/dev',
    '/some-unknown-page',
  ])('protected: %s', (p) => {
    expect(isPublicPath(p)).toBe(false);
  });
});
