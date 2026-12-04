import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { notFound, requireUser } = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error('NOT_FOUND');
  }),
  requireUser: vi.fn(),
}));
vi.mock('next/navigation', () => ({ notFound }));
vi.mock('@/lib/auth', () => ({ requireUser }));

import ErrorTestPage from './page';

describe('intentional error route gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ENABLE_COMPONENT_PREVIEW', undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('is unavailable in production before any user lookup', async () => {
    await expect(ErrorTestPage()).rejects.toThrow('NOT_FOUND');
    expect(requireUser).not.toHaveBeenCalled();
  });

  it.each(['development', 'production'])(
    'requires authentication when explicitly enabled in %s',
    async (environment) => {
      vi.stubEnv('NODE_ENV', environment);
      vi.stubEnv('ENABLE_COMPONENT_PREVIEW', '1');
      await ErrorTestPage();
      expect(notFound).not.toHaveBeenCalled();
      expect(requireUser).toHaveBeenCalledOnce();
    },
  );
});
