import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Logo } from './logo';

describe('Logo', () => {
  it('is named "Voyara" when not a link', async () => {
    const { container } = render(<Logo />);
    expect(screen.getByRole('img', { name: 'Voyara' })).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('is a home link named "Voyara home" with href', async () => {
    const { container } = render(<Logo href="/" tone="dark" />);
    const link = screen.getByRole('link', { name: 'Voyara home' });
    expect(link).toHaveAttribute('href', '/');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('draws the mark as a hidden svg and shows the word', () => {
    const { container } = render(<Logo />);
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(container).toHaveTextContent('Voyara');
  });
});
