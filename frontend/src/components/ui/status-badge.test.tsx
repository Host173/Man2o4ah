import { render, screen } from '@testing-library/react';
import { Plane } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { StatusBadge, type StatusTone } from './status-badge';

describe('StatusBadge', () => {
  it('always shows its word with a decorative icon', async () => {
    const { container } = render(
      <StatusBadge tone="success" label="Confirmed" />,
    );
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders every tone with its label', () => {
    const tones: StatusTone[] = [
      'success',
      'warning',
      'danger',
      'info',
      'neutral',
    ];
    for (const tone of tones) {
      const { container, unmount } = render(
        <StatusBadge tone={tone} label={`Status ${tone}`} />,
      );
      expect(screen.getByText(`Status ${tone}`)).toBeInTheDocument();
      expect(container.firstElementChild).toHaveAttribute('data-tone', tone);
      expect(container.querySelector('svg')).toBeInTheDocument();
      unmount();
    }
  });

  it('accepts a custom icon and native props', () => {
    render(
      <StatusBadge
        tone="info"
        label="In flight"
        icon={Plane}
        data-testid="badge"
      />,
    );
    expect(screen.getByTestId('badge')).toHaveTextContent('In flight');
  });
});
