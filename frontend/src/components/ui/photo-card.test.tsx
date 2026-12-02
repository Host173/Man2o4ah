import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { PhotoCard } from './photo-card';

describe('PhotoCard', () => {
  it('keeps details outside its title link and exposes them as a description', async () => {
    const { container } = render(
      <PhotoCard
        href="/explore/1"
        imageSrc="/dev/sample-photo.svg"
        imageAlt="Sample destination"
        title="Sample destination"
        rating={4.8}
        reviewCount={120}
        caption="Sample region"
        price="From {price}"
        showArrow
      />,
    );
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName('Sample destination');
    expect(links[0]).toHaveAttribute('href', '/explore/1');
    expect(links[0]).toHaveAccessibleDescription(
      'Rated 4.8 out of 5 from 120 reviews Sample region From {price}',
    );
    expect(
      within(links[0]).queryByText('From {price}'),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('lazy-loads the image by default and eagerly with priority', () => {
    const { rerender } = render(
      <PhotoCard
        href="/x"
        imageSrc="/dev/sample-photo.svg"
        imageAlt="Sample"
        title="Sample"
      />,
    );
    expect(screen.getByRole('img', { name: 'Sample' })).toHaveAttribute(
      'loading',
      'lazy',
    );
    rerender(
      <PhotoCard
        href="/x"
        imageSrc="/dev/sample-photo.svg"
        imageAlt="Sample"
        title="Sample"
        priority
      />,
    );
    expect(screen.getByRole('img', { name: 'Sample' })).toHaveAttribute(
      'loading',
      'eager',
    );
  });

  it('without an image renders a placeholder, never a broken img', async () => {
    const { container } = render(
      <PhotoCard
        href="/x"
        imageAlt="Sample destination"
        title="Sample destination"
      />,
    );
    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(screen.getByTestId('photo-card-placeholder')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('null rating shows "No ratings yet"; caption is shown', () => {
    render(
      <PhotoCard
        href="/x"
        imageAlt="S"
        title="Sample"
        rating={null}
        caption="Sample region"
      />,
    );
    expect(screen.getByText('No ratings yet')).toBeInTheDocument();
    expect(screen.getByText('Sample region')).toBeInTheDocument();
  });
});
