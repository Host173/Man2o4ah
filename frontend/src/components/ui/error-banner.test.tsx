import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ErrorBanner } from './error-banner';

describe('ErrorBanner', () => {
  it('is an alert with the message and no button without onRetry', async () => {
    const { container } = render(
      <ErrorBanner message="We could not load your trips." />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'We could not load your trips.',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows "Try again" that calls onRetry', async () => {
    const onRetry = vi.fn();
    const { container } = render(
      <ErrorBanner message="Failed." onRetry={onRetry} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('accepts a custom retry label', () => {
    render(
      <ErrorBanner message="Failed." onRetry={() => {}} retryLabel="Reload" />,
    );
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });
});
