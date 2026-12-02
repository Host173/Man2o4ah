import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { RatingStars } from './rating-stars';

describe('RatingStars', () => {
  it('has the accessible sentence and hides the visual parts', async () => {
    const { container } = render(
      <RatingStars rating={4.8} reviewCount={120} />,
    );
    expect(
      screen.getByText('Rated 4.8 out of 5 from 120 reviews'),
    ).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent(
      '4.8(120)',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows one decimal', () => {
    render(<RatingStars rating={4} reviewCount={3} tone="dark" />);
    expect(
      screen.getByText('Rated 4.0 out of 5 from 3 reviews'),
    ).toBeInTheDocument();
  });

  it('works without a review count', () => {
    render(<RatingStars rating={3.25} />);
    expect(screen.getByText('Rated 3.3 out of 5')).toBeInTheDocument();
  });

  it('null rating says "No ratings yet"', async () => {
    const { container } = render(<RatingStars rating={null} />);
    expect(screen.getByText('No ratings yet')).toBeInTheDocument();
    expect(container.querySelector('svg')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
