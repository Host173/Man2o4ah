import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { ImageGallery } from './image-gallery';

const images = [1, 2, 3].map((n) => ({
  id: `i${n}`,
  url: `/uploads/${n}.jpg`,
  alt: `Photo ${n}`,
}));

const thumb = (n: number) =>
  screen.getByRole('button', { name: `Open image ${n} of 3: Photo ${n}` });

describe('ImageGallery', () => {
  it('renders nothing without images', () => {
    const { container } = render(<ImageGallery images={[]} label="Photos" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('opens the lightbox from a thumbnail', async () => {
    render(<ImageGallery images={images} label="Hotel photos" />);
    await userEvent.click(thumb(2));
    const dialog = screen.getByRole('dialog', { name: 'Hotel photos' });
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByText('Image 2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Photo 2' })).toHaveAttribute(
      'src',
      '/uploads/2.jpg',
    );
  });

  it('moves with ArrowRight and ArrowLeft and stops at the ends', async () => {
    render(<ImageGallery images={images} label="Hotel photos" />);
    await userEvent.click(thumb(1));
    expect(
      screen.getByRole('button', { name: 'Previous image' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next image' })).toBeEnabled();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByText('Image 1 of 3')).toBeInTheDocument();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByText('Image 2 of 3')).toBeInTheDocument();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByText('Image 3 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next image' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Previous image' }),
    ).toBeEnabled();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByText('Image 2 of 3')).toBeInTheDocument();
  });

  it('moves with the Previous and Next buttons', async () => {
    render(<ImageGallery images={images} label="Hotel photos" />);
    await userEvent.click(thumb(1));
    await userEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByText('Image 2 of 3')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Previous image' }),
    );
    expect(screen.getByText('Image 1 of 3')).toBeInTheDocument();
  });

  it('closes on Escape and returns focus to the thumbnail', async () => {
    render(<ImageGallery images={images} label="Hotel photos" />);
    await userEvent.click(thumb(2));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(thumb(2)).toHaveFocus();
  });

  it('shows the missing-photo box for a broken image, never a broken one', async () => {
    render(<ImageGallery images={images} label="Hotel photos" />);
    await userEvent.click(thumb(1));
    fireEvent.error(screen.getByRole('img', { name: 'Photo 1' }));
    expect(screen.getByTestId('image-missing')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Photo 1' })).toBeInTheDocument();
    expect(screen.getByTestId('image-missing')).toHaveAttribute(
      'aria-label',
      'Photo 1',
    );
  });

  it('has no axe violations, closed and open', async () => {
    const { container } = render(
      <ImageGallery images={images} label="Hotel photos" />,
    );
    expect(await axe(container)).toHaveNoViolations();
    await userEvent.click(thumb(1));
    expect(await axe(container)).toHaveNoViolations();
  });
});
