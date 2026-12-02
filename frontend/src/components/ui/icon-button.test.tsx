import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Bell } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { IconButton } from './icon-button';

describe('IconButton', () => {
  it('is a button named by its label', async () => {
    const { container } = render(
      <IconButton icon={Bell} label="Notifications" />,
    );
    const button = screen.getByRole('button', { name: 'Notifications' });
    expect(button).toHaveAttribute('type', 'button');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('requires a label in TypeScript', () => {
    // @ts-expect-error `label` is required
    render(<IconButton icon={Bell} />);
  });

  it('shows a decorative badge; the count belongs in the label', async () => {
    const { container } = render(
      <IconButton
        icon={Bell}
        label="Notifications, 3 unread"
        badge={3}
        tone="dark"
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Notifications, 3 unread' }),
    ).toBeInTheDocument();
    const bubble = screen.getByText('3');
    expect(bubble).toHaveAttribute('aria-hidden', 'true');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('hides the badge at zero and caps it at 99+', () => {
    const { rerender } = render(
      <IconButton icon={Bell} label="Notifications" badge={0} />,
    );
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    rerender(<IconButton icon={Bell} label="Notifications" badge={150} />);
    expect(screen.getByText('99+')).toBeInTheDocument();
  });

  it('calls onClick and can be disabled', async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <IconButton icon={Bell} label="Bell" onClick={onClick} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Bell' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <IconButton icon={Bell} label="Bell" onClick={onClick} disabled />,
    );
    expect(screen.getByRole('button', { name: 'Bell' })).toBeDisabled();
  });
});
