import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/toast';
import { isComponentPreviewEnabled } from './preview-enabled';

const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
);
vi.mock('next/navigation', () => ({ notFound }));

async function renderPage() {
  const { default: Page } = await import('./page');
  return render(
    <ToastProvider>
      <Page />
    </ToastProvider>,
  );
}

describe('isComponentPreviewEnabled', () => {
  it('is on outside production', () => {
    expect(isComponentPreviewEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(isComponentPreviewEnabled({ NODE_ENV: 'test' })).toBe(true);
  });

  it('is off in production unless ENABLE_COMPONENT_PREVIEW is 1', () => {
    expect(isComponentPreviewEnabled({ NODE_ENV: 'production' })).toBe(false);
    expect(
      isComponentPreviewEnabled({
        NODE_ENV: 'production',
        ENABLE_COMPONENT_PREVIEW: 'true',
      }),
    ).toBe(false);
    expect(
      isComponentPreviewEnabled({
        NODE_ENV: 'production',
        ENABLE_COMPONENT_PREVIEW: '1',
      }),
    ).toBe(true);
  });
});

describe('/dev/components page', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    notFound.mockClear();
  });

  it('calls notFound in production without the flag', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ENABLE_COMPONENT_PREVIEW', '');
    const { default: Page } = await import('./page');
    expect(() => Page()).toThrow('NEXT_NOT_FOUND');
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it('renders the h1 in production with the flag', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ENABLE_COMPONENT_PREVIEW', '1');
    await renderPage();
    expect(notFound).not.toHaveBeenCalled();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Component preview' }),
    ).toBeVisible();
  });

  it('every section id starts with c- and is listed in the contents', async () => {
    await renderPage();
    const sections = document.querySelectorAll('main section[id]');
    expect(sections.length).toBeGreaterThan(20);
    for (const section of sections) {
      expect(section.id).toMatch(/^c-/);
      expect(
        screen.getByRole('navigation', { name: 'Components' }),
      ).toContainElement(document.querySelector(`a[href="#${section.id}"]`));
    }
  });
});
