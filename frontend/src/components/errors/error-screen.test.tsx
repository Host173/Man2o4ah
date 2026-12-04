import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import ErrorPage from '@/app/error';
import GlobalError from '@/app/global-error';

describe('error pages (FE-51)', () => {
  it.each([
    new Error('Private backend failure at internal-service.ts:42'),
    {
      message: 'Private backend failure',
      stack: 'private stack trace',
      digest: 'private-digest',
    },
    'Private backend failure',
    null,
  ])(
    'shows safe recovery UI without rendering the thrown value (%j)',
    async (error) => {
      const retry = vi.fn();
      const { container } = render(<ErrorPage error={error} retry={retry} />);

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Something went wrong',
      );
      expect(screen.getByRole('main')).not.toHaveTextContent(
        /private|internal-service|stack|digest/i,
      );
      expect(
        screen.getByRole('link', { name: 'Back to Home' }),
      ).toHaveAttribute('href', '/');
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(retry).toHaveBeenCalledTimes(1);
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it('renders a complete standalone global-error document without technical details', () => {
    const markup = renderToStaticMarkup(
      <GlobalError
        error={new Error('Private root-layout failure and stack trace')}
        retry={vi.fn()}
      />,
    );
    const document = new DOMParser().parseFromString(markup, 'text/html');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Something went wrong | Voyara');
    expect(document.body.querySelector('main')?.id).toBe('main');
    expect(document.body.querySelector('h1')?.textContent).toBe(
      'Something went wrong',
    );
    expect(document.body.querySelector('a[href="#main"]')).not.toBeNull();
    expect(document.body.querySelector('a[href="/"]')?.textContent).toBe(
      'Back to Home',
    );
    expect(markup).not.toMatch(/Private root-layout|stack trace/);
  });
});
