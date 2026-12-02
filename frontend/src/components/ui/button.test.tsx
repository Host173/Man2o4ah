import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ArrowRight } from 'lucide-react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { Button } from './button';

describe('Button', () => {
  it('renders a type="button" button with its label', async () => {
    const { container } = render(<Button>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toBeEnabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('keeps a passed type and forwards ref and native props', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button type="submit" ref={ref} data-testid="submit" aria-describedby="x">
        Send
      </Button>,
    );
    const button = screen.getByTestId('submit');
    expect(button).toHaveAttribute('type', 'submit');
    expect(button).toHaveAttribute('aria-describedby', 'x');
    expect(ref.current).toBe(button);
  });

  it('calls onClick', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is natively disabled and does not fire clicks', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Go
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('loading sets aria-busy, disables the button and keeps the label', async () => {
    const { container } = render(
      <Button variant="primary" loading>
        Pay now
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Pay now' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent('Pay now');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders every variant and size with the same label', () => {
    for (const variant of [
      'primary',
      'secondary',
      'outline',
      'danger',
    ] as const) {
      for (const size of ['md', 'lg', 'compact'] as const) {
        const { unmount } = render(
          <Button variant={variant} size={size} fullWidth>
            Label
          </Button>,
        );
        expect(
          screen.getByRole('button', { name: 'Label' }),
        ).toBeInTheDocument();
        unmount();
      }
    }
  });

  it('renders icons as decoration only', () => {
    const { container } = render(
      <Button iconEnd={ArrowRight}>View Details</Button>,
    );
    expect(
      screen.getByRole('button', { name: 'View Details' }),
    ).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('with href renders a link', async () => {
    const { container } = render(
      <Button href="/bookings/1" iconEnd={ArrowRight}>
        View Details
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'View Details' });
    expect(link).toHaveAttribute('href', '/bookings/1');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('keeps click callbacks on an enabled link', async () => {
    const onClick = vi.fn();
    const onClickCapture = vi.fn();
    render(
      <Button href="#next" onClick={onClick} onClickCapture={onClickCapture}>
        Next
      </Button>,
    );
    await userEvent.click(screen.getByRole('link', { name: 'Next' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClickCapture).toHaveBeenCalledTimes(1);
  });

  it.each(['disabled', 'loading'] as const)(
    'does not run link click callbacks while %s',
    async (state) => {
      const onClick = vi.fn();
      const onClickCapture = vi.fn();
      render(
        <Button
          href="#next"
          prefetch="auto"
          disabled={state === 'disabled'}
          loading={state === 'loading'}
          onClick={onClick}
          onClickCapture={onClickCapture}
        >
          Next
        </Button>,
      );
      const link = screen.getByRole('link', { name: 'Next' });
      expect(link).not.toHaveAttribute('prefetch');
      await userEvent.click(link);
      expect(onClick).not.toHaveBeenCalled();
      expect(onClickCapture).not.toHaveBeenCalled();
    },
  );

  it('a disabled link has no href and is aria-disabled', async () => {
    const { container } = render(
      <Button href="/next" disabled>
        Next
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Next' });
    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(await axe(container)).toHaveNoViolations();
  });
});
