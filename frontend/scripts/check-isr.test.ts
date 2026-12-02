// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { checkIsr, ISR_ROUTES } from './check-isr.mjs';

describe('ISR build gate', () => {
  const paths = { '/blog/[id]/page': '/blog/[id]' };

  it('explicitly reports future page tickets as pending', () => {
    expect(checkIsr({}, { routes: {}, dynamicRoutes: {} })).toEqual(ISR_ROUTES);
  });

  it('rejects an implemented dynamic SSR page', () => {
    expect(() => checkIsr(paths, { routes: {}, dynamicRoutes: {} })).toThrow(
      'not an on-demand ISR',
    );
  });

  it('does not mistake implemented pages in route groups for pending pages', () => {
    expect(() =>
      checkIsr(
        { '/(public)/blog/[id]/page': '/blog/[id]' },
        { routes: {}, dynamicRoutes: {} },
      ),
    ).toThrow('not an on-demand ISR');
  });

  it('rejects a static-only page with no on-demand generation', () => {
    expect(() =>
      checkIsr(paths, {
        routes: {},
        dynamicRoutes: { '/blog/[id]': { fallback: false } },
      }),
    ).toThrow();
  });

  it('accepts on-demand ISR with no prebuilt IDs', () => {
    expect(
      checkIsr(paths, {
        routes: {},
        dynamicRoutes: {
          '/blog/[id]': { fallback: null, fallbackRevalidate: 60 },
        },
      }),
    ).toEqual(['/authors/[id]', '/explore/[id]']);
  });

  it('rejects on-demand static pages without positive revalidation', () => {
    expect(() =>
      checkIsr(paths, {
        routes: {},
        dynamicRoutes: { '/blog/[id]': { fallback: null } },
      }),
    ).toThrow('positive ISR interval');
  });

  it('rejects generated pages without positive revalidation', () => {
    expect(() =>
      checkIsr(paths, {
        routes: {
          '/blog/123': {
            srcRoute: '/blog/[id]',
            initialRevalidateSeconds: false,
          },
        },
        dynamicRoutes: {
          '/blog/[id]': { fallback: null, fallbackRevalidate: 60 },
        },
      }),
    ).toThrow('positive ISR interval');
  });
});
