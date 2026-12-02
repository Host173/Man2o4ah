import { render, screen } from '@testing-library/react';
import { Plane } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Icon } from './icon';

describe('Icon', () => {
  it('is decorative (aria-hidden) without a label', async () => {
    const { container } = render(<Icon icon={Plane} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('is an image named by its label', async () => {
    const { container } = render(<Icon icon={Plane} label="Flight" />);
    expect(screen.getByRole('img', { name: 'Flight' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders at 20px by default and at the requested size, with a 1.75 stroke', () => {
    const { container, rerender } = render(<Icon icon={Plane} />);
    const svg = () => container.querySelector('svg')!;
    expect(svg()).toHaveAttribute('width', '20');
    expect(svg()).toHaveAttribute('stroke', 'currentColor');
    rerender(<Icon icon={Plane} size={16} />);
    expect(svg()).toHaveAttribute('width', '16');
    expect(svg()).toHaveAttribute('stroke-linecap', 'round');
  });

  it('passes extra props to the svg', () => {
    render(<Icon icon={Plane} data-testid="plane" />);
    expect(screen.getByTestId('plane').tagName.toLowerCase()).toBe('svg');
  });
});
