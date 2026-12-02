import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { Pagination } from './pagination';

const hrefFor = (page: number) => `/bookings?status=past&page=${page}`;

describe('Pagination', () => {
  it('is a nav landmark with the page indicator', async () => {
    const { container } = render(
      <Pagination page={2} totalPages={5} hrefFor={hrefFor} />,
    );
    expect(
      screen.getByRole('navigation', { name: 'Pagination' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 5')).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('uses hrefFor for both links in the middle', () => {
    const spy = vi.fn(hrefFor);
    render(<Pagination page={3} totalPages={5} hrefFor={spy} />);
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '/bookings?status=past&page=2',
    );
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/bookings?status=past&page=4',
    );
    expect(spy).toHaveBeenCalledWith(2);
    expect(spy).toHaveBeenCalledWith(4);
  });

  it('page 1: Previous is a disabled button, not a link', async () => {
    const { container } = render(
      <Pagination page={1} totalPages={3} hrefFor={hrefFor} />,
    );
    expect(
      screen.queryByRole('link', { name: 'Previous' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Next' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('last page: Next is a disabled button', () => {
    render(<Pagination page={3} totalPages={3} hrefFor={hrefFor} />);
    expect(
      screen.queryByRole('link', { name: 'Next' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Previous' })).toBeInTheDocument();
  });

  it('renders nothing for a single page', () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} hrefFor={hrefFor} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
