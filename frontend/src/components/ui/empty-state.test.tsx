import { render, screen } from '@testing-library/react';
import { Compass } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Button } from './button';
import { EmptyState } from './empty-state';

describe('EmptyState', () => {
  it('shows a heading, guidance and one action', async () => {
    const { container } = render(
      <EmptyState
        icon={Compass}
        title="No trips yet"
        description="Search for a destination to start planning."
        action={
          <Button variant="primary" href="/explore">
            Explore
          </Button>
        }
      />,
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'No trips yet' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Search for a destination to start planning.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore' })).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('uses the requested heading level and works without description or action', () => {
    render(
      <EmptyState
        icon={Compass}
        title="Nothing here"
        headingLevel={3}
        tone="page"
      />,
    );
    expect(
      screen.getByRole('heading', { level: 3, name: 'Nothing here' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
