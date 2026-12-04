import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TextLink } from './text-link';

describe('TextLink', () => {
  it('is a link with its text as name', async () => {
    const { container } = render(<TextLink href="/trips">View all</TextLink>);
    const link = screen.getByRole('link', { name: 'View all' });
    expect(link).toHaveAttribute('href', '/trips');
    expect(container.querySelector('svg')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('adds a decorative arrow with `arrow`', async () => {
    const { container } = render(
      <TextLink href="/trips" arrow>
        View all
      </TextLink>,
    );
    expect(screen.getByRole('link', { name: 'View all' })).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('forwards native props', () => {
    render(
      <TextLink
        href="/x"
        prefetch={false}
        data-testid="link"
        aria-current="page"
      >
        X
      </TextLink>,
    );
    expect(screen.getByTestId('link')).toHaveAttribute('aria-current', 'page');
  });
});
